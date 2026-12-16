import type { WindowId, WindowOpenRequest, WindowState } from '@nide/core/contracts/window.ts'

/**
 * 插件作者 API。
 *
 * 插件**只能**通过这里调宿主：拿不到 `host` 的实现，也没有任意 IPC 通道。
 * 每次调用都会带上 `caller.pluginId`（由宿主侧的桥注入），宿主据此按插件的 manifest
 * 判断权限（ADR 0015 / 0016 的依赖面收口也靠这条边界）。
 *
 * 这个包**不导出** Cordis 的上下文，也不导出任何 host 侧实现。
 */

/**
 * preload 暴露在 `window.nideHost` 上的桥。
 *
 * 这是 preload 与 sdk 之间的约定；插件不应该直接碰它，而是用 {@link useHost}。
 */
export interface HostBridge {
  /** host 的 port 是否已经挂上 */
  available(): boolean
  /** 调一个 host 方法 */
  invoke<T = unknown>(namespace: string, method: string, ...args: unknown[]): Promise<T>
}

/** 建窗时注入的启动信息（首帧之前就确定，见 ADR 0017）。 */
export interface BootInfo {
  /**
   * 本窗口的 id（窗口是注册的，见 ADR 0018）。
   *
   * `null` 表示启动信息不完整（建窗时没带 `--nide-window=`）——那是装配 bug，
   * 不要猜一个默认窗口。
   */
  window: WindowId | null
  /** 当前语言（BCP 47，例如 `zh-CN`） */
  locale: string
  /** 当前项目根的绝对路径；欢迎窗口为 `null` */
  projectPath: string | null
  /** 启动失败的原因（错误窗口显示）；正常启动为 `null` */
  reason?: string | null
}

declare global {
  interface Window {
    /** preload 注入的宿主桥；独立运行的页面里可能不存在 */
    nideHost?: HostBridge
    /** preload 注入的启动信息 */
    __NIDE_BOOT__?: BootInfo
  }
}

/** 宿主 API 门面。 */
export interface HostApi {
  /**
   * host 是否可用。
   *
   * @returns port 已挂上时为 `true`
   */
  available(): boolean

  /**
   * 调一个宿主方法。
   *
   * @param namespace - 服务名，与 host 侧 `ctx.<name>` 对应（例如 `project`）
   * @param method - 方法名（例如 `list`）
   * @param args - 参数；会原样交给 host 的 handler
   * @returns host 的返回值
   * @throws {Error} 桥不存在、桥在调用期间断开、或 host 返回错误时
   */
  invoke<T = unknown>(namespace: string, method: string, ...args: unknown[]): Promise<T>
}

/**
 * 取当前可用的宿主桥。
 *
 * @returns 桥；不在 Electron 里（例如单测）或 preload 未注入时为 `undefined`
 */
function bridge(): HostBridge | undefined {
  return typeof window === 'undefined' ? undefined : window.nideHost
}

/**
 * 宿主 API 的唯一门面对象。
 *
 * 方法每次调用都重新读全局桥，所以 host 重启后不用重新取门面；
 * 对象本身始终是同一个——`useEffect(..., [host])` 不会每次渲染都重跑
 * （每次返回新对象会让依赖它的 effect 陷入"调用 → setState → 再调用"的死循环）。
 */
const hostApi: HostApi = {
  available: () => bridge()?.available() ?? false,
  invoke: <T>(namespace: string, method: string, ...args: unknown[]): Promise<T> => {
    const current = bridge()
    if (!current) return Promise.reject(new Error('host bridge is not available'))
    return current.invoke<T>(namespace, method, ...args)
  }
}

/**
 * 取宿主 API 门面。
 *
 * **不是 React Hook**：可以在任何地方调用（组件里、事件回调里、模块顶层）。
 * 每次调用都读一次全局桥，所以 host 重启后不需要重新获取；
 * 返回的门面是同一个稳定对象，可以安全地放进 React 依赖数组。
 *
 * @returns 门面对象；桥不存在时 `available()` 为 `false`，`invoke` 会 reject
 */
export function useHost(): HostApi {
  return hostApi
}

/**
 * 读启动信息（窗口 id、语言、当前项目）。
 *
 * @returns 启动信息；不在窗口里运行时返回 `null`
 */
export function bootInfo(): BootInfo | null {
  if (typeof window === 'undefined') return null
  return window.__NIDE_BOOT__ ?? null
}

/**
 * 当前窗口的 id。
 *
 * @returns 窗口 id；没有启动信息或启动信息不完整时返回 `null`
 *   （不猜默认窗口——猜出来的 id 只会让排障更难）
 */
export function currentWindow(): WindowId | null {
  return bootInfo()?.window ?? null
}

/**
 * 插件 UI 可以直接用的类型：模板与插槽内容。
 *
 * 只是转出，方便插件作者只依赖 `sdk` 一个包就能写界面（实现仍在 `ui`）。
 */
export type { Slots, SlotContent, TemplateComponent } from '@nide/ui-contracts'

/**
 * preload 暴露在 `window.nideWindow` 上的窗口控制桥。
 *
 * `frame: false` 的窗口没有系统按钮，最小化 / 最大化 / 关闭都走这里。
 */
export interface WindowBridge {
  /** 最小化当前窗口 */
  minimize(): void
  /** 最大化 / 还原 */
  toggleMaximize(): void
  /** 关闭当前窗口 */
  close(): void
  /**
   * 请求主进程再开一扇窗。
   *
   * 尺寸与是否回退由 host 的窗口注册表决定；这里只给 id 与可选的项目路径。
   *
   * @param request - 窗口 id 与项目路径
   */
  openWindow(request: WindowOpenRequest): void
  /**
   * 订阅窗口状态（最大化、焦点）。
   *
   * @param listener - 状态变化时调用
   * @returns 取消订阅函数
   */
  onStateChange(listener: (state: WindowState) => void): () => void
}

declare global {
  interface Window {
    /** preload 注入的窗口控制桥；不在窗口里运行时可能不存在 */
    nideWindow?: WindowBridge
    /** preload 注入的对话框桥 */
    nideDialog?: DialogBridge
  }
}

/**
 * preload 暴露在 window.nideDialog 上的对话框桥。
 */
export interface DialogBridge {
  /**
   * 选一个目录。
   *
   * @param title - 对话框标题（可选）
   * @returns 选中的绝对路径；取消时为 
ull
   */
  pickDirectory(title?: string): Promise<string | null>
}

/**
 * 选一个目录（新建/打开项目用）。
 *
 * 桥不存在时（单测、非 Electron 环境）返回 
ull。
 *
 * @param title - 对话框标题
 * @returns 绝对路径；取消或不可用时为 
ull
 */
export async function pickDirectory(title?: string): Promise<string | null> {
  if (typeof window === 'undefined') return null
  return window.nideDialog?.pickDirectory(title) ?? null
}

/**
 * 取窗口控制桥。
 *
 * 桥不存在时（单测、非 Electron 环境）返回一组空操作——窗口按钮点了没反应，
 * 但不该让整个界面崩掉。
 *
 * @returns 窗口控制 API
 */
export function windowControls(): WindowBridge {
  const bridge = (): WindowBridge | undefined =>
    typeof window === 'undefined' ? undefined : window.nideWindow

  return {
    minimize: () => bridge()?.minimize(),
    toggleMaximize: () => bridge()?.toggleMaximize(),
    close: () => bridge()?.close(),
    openWindow: (request) => bridge()?.openWindow(request),
    onStateChange: (listener) => bridge()?.onStateChange(listener) ?? (() => {})
  }
}
