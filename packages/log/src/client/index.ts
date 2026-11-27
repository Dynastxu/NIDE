import type { LogLevel } from '@nide/core/log/format.ts'
import { createConsoleExporter } from '../exporters/console.ts'
import { renderLine, type LogExporter } from '../message.ts'

/**
 * client 半：控制台 exporter，外加一个可注入的出口。
 *
 * 渲染进程没有 `fs`，日志要落盘只能转给主进程。转发通道（preload 的 IPC）还没建，
 * 所以这里留一个 {@link LogClientOptions.sink}：`apps/desktop` 在引导壳里把
 * "发给主进程"的函数传进来即可，`log` 不依赖任何 IPC 细节。
 */

/** client 半需要的上下文（Cordis `Context` 的子集）。 */
export interface LogClientContext {
  /** Cordis 的日志服务：注册 exporter */
  logger: { exporter(exporter: LogExporter): void }
}

/** client 半的选项。 */
export interface LogClientOptions {
  /** 输出阈值；默认 `info`（渲染进程读不到 env，由 apps 解析后传进来） */
  level?: LogLevel
  /** 追加的出口，例如"把这一行发给主进程写盘" */
  sink?: (line: string) => void
}

/**
 * 创建 client 侧的日志插件。
 *
 * @param options - 阈值与额外出口
 * @returns Cordis 插件：`apply` 里注册一个 console exporter
 */
export function createLogClientPlugin(options: LogClientOptions = {}): {
  name: string
  apply: (ctx: LogClientContext) => void
} {
  const level = options.level ?? 'info'

  return {
    name: 'nide:log:client',
    /**
     * 注册 console exporter；给了 `sink` 就再写一份出去。
     *
     * @param ctx - client 上下文
     */
    apply(ctx: LogClientContext): void {
      ctx.logger.exporter(createConsoleExporter({ level }))
      if (options.sink) {
        const sink = options.sink
        ctx.logger.exporter({
          export(message): void {
            sink(renderLine(message))
          }
        })
      }
    }
  }
}

/** 默认的 client 插件：只写控制台。 */
export const logClientPlugin = createLogClientPlugin()

export default logClientPlugin
