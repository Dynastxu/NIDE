/**
 * 窗口契约：窗口是**注册**的，不是一个封闭的联合类型。
 *
 * 这里只放"跨进程共用的形状"：
 * - 窗口 id 是字符串，具体有哪些由注册表（`windows` 能力）决定；
 * - 描述符由窗口包的 host 半注册，主进程照着它建窗；
 * - 建窗参数用 `--nide-window=<id>` 传给渲染进程；两边必须用同一个前缀。
 *
 * 没有"必存在窗口"清单：窗口只会在**尝试打开时**被发现缺失，此时回退到错误窗口；
 * 连错误窗口都没有，就是启动链路的致命错误（ADR 0018）。
 */

/**
 * 窗口 id。
 *
 * 约定：小写、短横线分隔、非空（`main`、`window-error` 这类）。
 * 已知 id 的自动补全来自生成物 `windows.generated.ts`，不在这里写死。
 */
export type WindowId = string

/**
 * 错误窗口的 id。它自己也走注册表 —— 缺了它就没有"兜底"可言。
 *
 * 放在 `core` 是因为三个地方要认同一个字符串：启动器（回退目标）、
 * `window-error` 包（注册时用）、渲染进程（按 argv 挂载）。
 */
export const ERROR_WINDOW_ID: WindowId = 'window-error'

/**
 * 判断一个值能不能当窗口 id 用。
 *
 * 只做形状校验（非空、无空白），**不判断它是否已注册** —— 注册与否是 host 的事。
 *
 * @param value - 任意值（通常来自 argv 或 IPC，属于不可信输入）
 * @returns 形状合法时为 `true`；否则 `false`（不抛错）
 */
export function isWindowId(value: unknown): value is WindowId {
  return typeof value === 'string' && value.length > 0 && !/\s/.test(value)
}

/**
 * 建窗时喂给渲染进程的 argv 前缀，形如 `--nide-window=settings`。
 *
 * preload 用 `process.argv.find(startsWith(...))` 同步读取：窗口 id 必须在**首帧之前**
 * 确定，异步 IPC 会先画出错误的界面再跳一下。
 */
export const WINDOW_ARG_PREFIX = '--nide-window='

/**
 * 传给窗口的项目根路径，形如 `--nide-project=D%3A%5Cbook`（URL 编码）。
 *
 * 设置窗口要按项目显示不同内容；没有项目时**不带这个参数**，而不是带空串。
 */
export const PROJECT_ARG_PREFIX = '--nide-project='

/**
 * 渲染进程请求"再开一扇窗"。
 *
 * 只带 id 与可选项目路径：尺寸、是否回退都由 host 的窗口注册表决定，渲染进程不碰描述符。
 */
export interface WindowOpenRequest {
  /** 目标窗口 id */
  id: WindowId
  /** 项目根路径；与项目无关的窗口不带 */
  projectPath?: string | null
}

/**
 * 一个窗口的描述符。由窗口包的 host 半注册进 `ctx.windows`。
 *
 * 主进程不关心窗口做什么，只照着它建窗：尺寸与最小尺寸。
 */
export interface WindowDescriptor {
  /** 窗口 id，全局唯一；重复注册是错误 */
  id: WindowId
  /** 初始宽度（像素） */
  width: number
  /** 初始高度（像素） */
  height: number
  /** 最小宽度；省略表示不限制 */
  minWidth?: number
  /** 最小高度；省略表示不限制 */
  minHeight?: number
}

/**
 * "要打开一个窗口"时的三种结果。
 *
 * 失败是**值**不是异常：缺窗口是可预期状态（用户点了"设置"但那个包没装），
 * 只有连错误窗口都缺才算致命 —— 那是启动链路自己的 bug。
 */
export type WindowOpenPlan =
  /** 目标窗口已注册，直接开 */
  | { kind: 'direct'; window: WindowDescriptor }
  /** 目标缺失，回退到错误窗口；`missing` 是要显示的缺失项 */
  | { kind: 'fallback'; window: WindowDescriptor; missing: WindowId }
  /** 连错误窗口都缺：没有兜底，视为启动器崩溃 */
  | { kind: 'fatal'; missing: WindowId }

/** 渲染进程 ↔ 主进程的窗口通道名。 */
export const WINDOW_CHANNELS = {
  /** 同步查询窗口状态（最大化 / 焦点） */
  stateSync: 'nide:window:state-sync',
  /** 窗口状态变化推送 */
  stateChanged: 'nide:window:state-changed',
  /** 窗口动作（最小化 / 最大化 / 关闭） */
  action: 'nide:window:action',
  /** 打开另一扇窗口（按 id） */
  open: 'nide:window:open'
} as const

/** 自绘标题栏需要的窗口状态。 */
export interface WindowState {
  /** 是否最大化 */
  maximized: boolean
  /** 是否有焦点 */
  focused: boolean
}

/** 标题栏按钮能发的动作。 */
export type WindowAction = 'minimize' | 'toggle-maximize' | 'close'
