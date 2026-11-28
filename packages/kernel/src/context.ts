import type { Context } from '@deepseek-ai/cordis'

/**
 * 宿主运行时的**契约**（ADR 0020）。
 *
 * 这里只有类型，没有任何实现：`RpcRegistry`、`ShellBridge`、MessagePort 协议都在
 * bootstrap（`apps/desktop/src/host/kernel/`）。能力包只依赖这里的接口。
 *
 * 为什么不把契约放进 `core`：`NideContext extends Context` 必须 import
 * `@deepseek-ai/cordis`，而 `core` 的规则是零依赖。为什么不放进 `apps`：能力包不许
 * import bootstrap（ADR 0009）。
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
 * 宿主侧能力包拿到的 ctx。
 *
 * 在 Cordis 的 `Context` 之上多了三样由 bootstrap 提供的东西。**它只是类型**：
 * 不在 `declare module '@deepseek-ai/cordis'` 里做全局增强，否则渲染进程那棵树也会被
 * 类型系统说成有 `rpc`（它没有）。能力包只增强**自己的**服务。
 */
export interface NideContext extends Context {
  /** RPC 注册表：服务把自己的方法暴露给渲染进程 */
  rpc: RpcFacade
  /** 宿主环境 */
  hostEnv: HostEnvironment
  /** 反向桥 */
  shell: ShellFacade
}

/**
 * 宿主服务表：**名字与类型都放这里**，一处登记。
 *
 * 能力包用模块增强往里加自己的服务：
 *
 * ```ts
 * declare module '@nide/kernel/context' {
 *   interface NideServices { project: ProjectService }
 * }
 * ```
 *
 * 这一行同时给出两件事：
 * - `ctx.project` 的类型（{@link NideContext} 继承本接口）；
 * - `inject: ['project']` 的合法性（{@link ServiceName} = 本接口的键）。
 *
 * 为什么不增强 `@deepseek-ai/cordis` 的 `Context`：那样每个宿主能力都得 import cordis。
 * 增强这里之后，**cordis 只出现在 kernel 一个包里**，换框架只改这一处。
 */
export interface NideServices {
  /** RPC 注册表（bootstrap 提供） */
  rpc: RpcFacade
  /** 宿主环境（bootstrap 提供） */
  hostEnv: HostEnvironment
  /** 反向桥（bootstrap 提供） */
  shell: ShellFacade
}

/** 合法的 `inject` 名字：内置三个 + 能力包自己登记的。 */
export type ServiceName = keyof NideServices

/**
 * 宿主侧能力包拿到的 ctx。
 *
 * 在 Cordis 的 `Context` 之上叠加 {@link NideServices}。能力包只增强 `NideServices`，
 * 不需要 import cordis。
 */
export interface NideContext extends Context, NideServices {}

/**
 * 宿主能力的插件形状。
 *
 * 与 Cordis 的插件对象一致，只是把 `apply` 的参数收窄成 {@link NideContext}、
 * `inject` 收窄成 {@link ServiceName}，让能力包不用自己 cast。
 */
export interface HostPlugin {
  /** 插件名，例如 `nide:project` */
  name: string
  /** 依赖的服务名；Cordis 等它们就绪后才调用 `apply` */
  inject?: readonly ServiceName[]
  /**
   * 挂载时调用。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: NideContext): void
}
