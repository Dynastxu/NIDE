import type { Context, Plugin } from 'cordis'
import { resolveHostEnvironment, type HostEnvironment, type HostEnvironmentInput } from '../env.ts'
import { createRpcRegistry, type HostPortLike, type RpcFacade } from '../rpc.ts'

/**
 * `host` 包对外的服务：`ctx.host`。
 *
 * 所有宿主能力都 `inject: ['host']`，从它拿路径与 RPC 注册表。
 */
export interface HostServices {
  /** 算好的宿主环境（`userDataDir` / `profileDir` …） */
  env: HostEnvironment
  /** RPC 注册表：能力把方法暴露给渲染进程 */
  rpc: RpcFacade
}

/**
 * 给 `Context` 补上 `host`。
 *
 * 这是本包**唯一**的 Context 增强：谁提供，谁声明。能力包只用不声明。
 */
declare module 'cordis' {
  interface Context {
    host: HostServices
  }
}

/** 挂载 `host` 时 bootstrap 需要给的东西。 */
export interface HostConfig {
  /** 原始路径（bootstrap 知道 Electron 的 userData 与应用根） */
  env: HostEnvironmentInput
  /** host 侧的 MessagePort（由主进程建好后递进来） */
  port: HostPortLike
}

/**
 * host 运行时插件。
 *
 * `apply` 里做两件事：算出环境、把 RPC 注册表接到端口上，然后统一 `provide('host')`。
 * 其余能力由 `inject: ['host']` 等它就绪。
 */
export const hostPlugin = {
  name: 'nide:host',

  /**
   * 挂载 host 运行时。
   *
   * @param ctx - 宿主上下文
   * @param config - 路径与端口
   */
  apply(ctx: Context, config: HostConfig): void {
    ctx.provide('host', {
      env: resolveHostEnvironment(config.env),
      rpc: createRpcRegistry(config.port)
    })
  }
} satisfies Plugin

export default hostPlugin
