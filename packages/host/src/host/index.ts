import fs from 'node:fs'
import path from 'node:path'
import type { Context, Plugin } from 'cordis'
import { resolveHostEnvironment, type HostEnvironment, type HostEnvironmentInput } from '../env.ts'
import { RpcRegistry, type HostPortLike, type RpcFacade } from '../rpc.ts'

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
  /**
   * 接上一个新的渲染进程端口。
   *
   * 每次窗口加载（含开发态热重载）主进程都会送一条新端口；注册表把回包广播给所有
   * 已接上的端口，所以重载后的页面不会"等不到端口"。旧端口随窗口销毁自然失效。
   *
   * @param port - 新端口（主进程送来的 `MessagePortMain`）
   */
  attachPort(port: HostPortLike): void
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
  /** 第一个 host 侧端口（由主进程建好后递进来） */
  port: HostPortLike
}

/**
 * host 运行时插件。
 *
 * `apply` 里做两件事：算出环境、装好 RPC 注册表（支持后续接入的新端口），然后统一
 * `provide('host')`。其余能力由 `inject: ['host']` 等它就绪。
 */
export const hostPlugin = {
  name: 'nide:host',

  /**
   * 挂载 host 运行时。
   *
   * @param ctx - 宿主上下文
   * @param config - 路径与第一个端口
   */
  apply(ctx: Context, config: HostConfig): void {
    /** 当前接上的渲染进程端口；回包广播给全部端口。 */
    const ports: HostPortLike[] = []
    const env = resolveHostEnvironment(config.env)

    // dev 排障：写仓库根，保证一定能看到（终端 stdio 与用户目录都可能不可用）
    const debugFile = path.join(env.appRoot, 'host-debug.log')
    const debug = (line: string): void => {
      try {
        fs.mkdirSync(path.dirname(debugFile), { recursive: true })
        fs.appendFileSync(debugFile, `${new Date().toISOString()} ${line}\n`, 'utf8')
      } catch {
        // 排障日志写失败不影响运行
      }
    }
    debug('host 启动')

    const rpc = new RpcRegistry({
      onRequest: env.isDev
        ? (request) => {
            console.log('[host] rpc', request.namespace, request.method, request.args)
            debug(`rpc ${request.namespace}.${request.method} ${JSON.stringify(request.args)}`)
          }
        : undefined,
      onError: env.isDev
        ? (error, request) => {
            console.error('[host] rpc error', request.namespace, request.method, error)
            debug(`rpc error ${request.namespace}.${request.method} ${String(error)}`)
          }
        : undefined,
      send: (response) => {
        // 旧端口可能随窗口销毁而失效：广播时逐个吞掉发送失败，不能因为一个坏端口
        // 让还活着的渲染进程收不到回包。
        for (const port of ports) {
          try {
            port.postMessage(response)
          } catch (error) {
            if (env.isDev) console.error('[host] 回包发送失败', error)
            debug(`回包发送失败 ${String(error)}`)
          }
        }
      }
    })

    /**
     * 接上一个端口：登记 + 把入站帧交给注册表。
     *
     * @param port - 渲染进程端口
     */
    const attachPort = (port: HostPortLike): void => {
      debug(`attachPort（当前 ${ports.length + 1} 个端口）`)
      ports.push(port)
      port.on('message', (event) => {
        void rpc.handle(event.data)
      })
      // MessagePortMain 在 start() 之前会把入站消息排队——不调它，RPC 永远收不到
      port.start?.()
    }

    attachPort(config.port)

    ctx.provide('host', {
      env,
      rpc,
      attachPort
    })
  }
} satisfies Plugin

export default hostPlugin
