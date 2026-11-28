import type { Context } from 'cordis'

/**
 * 宿主运行时的**契约**（ADR 0020）。
 *
 * `cordis` 这个名字是别名（`pnpm-workspace.yaml` 的 catalog 指向
 * `npm:@deepseek-ai/cordis@4.1.0`）。所以：
 * - 换 cordis 实现 = 改 catalog 那一行，代码一行不用动；
 * - 能力包 import 的也是 `cordis`，与 Cordis 文档一致。
 *
 * 这里只多两样东西：三个宿主专属的服务类型，和对 `Context` 的增强。
 */

/** 宿主进程的运行环境，由 bootstrap 在启动时填好。 */
export interface HostEnvironment {
  /** `NIDE_HOME` 的绝对路径 */
  home: string
  /** 当前 profile 目录的绝对路径 */
  profileDir: string
  /** Electron 的 userData 目录（projects.json、日志、插件存储都在这里） */
  userDataDir: string
  /** 应用根目录（内置插件路径的基准） */
  appRoot: string
}

/** 一个 RPC 方法。参数是不可信输入，handler 自己校验。 */
export type RpcHandler = (...args: unknown[]) => unknown | Promise<unknown>

/** 一个 RPC 命名空间：方法名 → handler。 */
export type RpcHandlers = Record<string, RpcHandler>

/**
 * 能力包看到的 RPC 注册表形状。
 *
 * 只有注册/注销——**调用**是宿主内部的事（渲染进程经 MessagePort 发帧，bootstrap 分发）。
 */
export interface RpcFacade {
  /**
   * 注册一个命名空间。
   *
   * @param namespace - 服务名，与 `ctx.<name>` 对应
   * @param handlers - 方法表
   * @throws {Error} 同名命名空间已注册时
   */
  register(namespace: string, handlers: RpcHandlers): void

  /**
   * 注销一个命名空间。
   *
   * @param namespace - 服务名
   */
  unregister(namespace: string): void
}

/**
 * 反向桥：host 调 Electron 只有主进程能做的事（`safeStorage` / `nativeTheme` / 系统对话框）。
 *
 * 实现是 MessagePort + 请求 id，在 bootstrap；这里只描述"能怎么调"。
 */
export interface ShellFacade {
  /**
   * 调一个 shell 方法。
   *
   * @param method - 方法名，例如 `safeStorage.encrypt`
   * @param args - 参数（结构化克隆）
   * @returns 主进程的返回值
   * @throws {Error} 桥未连接或主进程返回错误时
   */
  call<T = unknown>(method: string, args?: readonly unknown[]): Promise<T>
}

/**
 * 给 Cordis 的 `Context` 补上三个宿主专属服务。
 *
 * 能力包增强**自己的**服务时也用同一个目标：
 *
 * ```ts
 * declare module 'cordis' {
 *   interface Context { project: ProjectService }
 * }
 * ```
 *
 * 增强只对**引入了 kernel 的编译单元**生效（host 侧）；渲染进程不依赖 kernel，
 * 所以它那棵树不会凭空多出 `rpc` / `hostEnv`。
 */
declare module 'cordis' {
  interface Context {
    /** RPC 注册表：服务把自己的方法暴露给渲染进程 */
    rpc: RpcFacade
    /** 宿主环境 */
    hostEnv: HostEnvironment
    /** 反向桥 */
    shell: ShellFacade
  }
}

/** 宿主侧能力包拿到的 ctx（增强后的 `Context`，只是为了读起来直白）。 */
export type NideContext = Context

/**
 * 宿主能力的插件形状。
 *
 * 为什么不直接用 Cordis 的 `Plugin`：它的 `inject?: Inject` 默认是
 * `Inject<Dict>` → `(string | number)[]`，**拼错了不会报错**。这里把 `inject`
 * 收窄成 `keyof Context`（增强后的），于是 `inject: ['projectt']` 会被类型挡住；
 * 而 `project` 这类服务只要在 `declare module 'cordis'` 里增强过，就自动合法 ——
 * 不需要再维护一份服务名表。
 *
 * 已知误报：`on` / `emit` / `logger` 这些 `Context` 成员也会被接受，但没人会
 * 去 inject 它们；误报方向是"放过"，不会挡住正确写法。
 */
export interface HostPlugin {
  /** 插件名，例如 `nide:project` */
  name: string
  /** 依赖的服务名；Cordis 等它们就绪后才调用 `apply` */
  inject?: (keyof Context & string)[]
  /**
   * 挂载时调用。
   *
   * @param ctx - 宿主上下文
   * @param config - profile 行里给的配置（可选）
   */
  apply(ctx: NideContext, config?: unknown): void
}
