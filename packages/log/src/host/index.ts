import path from 'node:path'
import process from 'node:process'
import { parseLogLevel } from '@nide/core/log/format.ts'
import { createConsoleExporter } from '../exporters/console.ts'
import { createFileExporter } from '../exporters/file.ts'
import type { LogExporter } from '../message.ts'

/**
 * host 半：控制台 + 文件两个 exporter。
 *
 * 文件落在 `<userData>/logs/nide-YYYYMMDD.log`，保留 7 天。阈值来自
 * `NIDE_LOG_LEVEL`（开发时覆盖用）；偏好落地后改成读 `ctx.preferences.logLevel`。
 *
 * 这里用**结构化类型**描述 ctx，不 import cordis：这个包只需要 `logger.exporter`
 * 与 `hostEnv.userDataDir` 两样东西。等第一个需要 `ctx.provide` 的宿主能力落地时，
 * 再统一换成 `NideContext`。
 */

/** host 半需要的上下文（Cordis `Context` 的子集）。 */
export interface LogHostContext {
  /** Cordis 的日志服务：注册 exporter */
  logger: { exporter(exporter: LogExporter): void }
  /** 宿主环境：userData 目录的绝对路径 */
  hostEnv: { userDataDir: string }
}

/**
 * host 侧的日志插件。
 *
 * `apply` 里注册两个 exporter；顺序无所谓（Cordis 会把同一条消息依次交给每个 exporter）。
 */
export const logHostPlugin = {
  name: 'nide:log:host',
  inject: ['hostEnv'],

  /**
   * 按环境变量配置阈值，并装上控制台与文件两个 exporter。
   *
   * @param ctx - host 上下文
   */
  apply(ctx: LogHostContext): void {
    const level = parseLogLevel(process.env.NIDE_LOG_LEVEL)
    ctx.logger.exporter(createConsoleExporter({ level }))
    ctx.logger.exporter(
      createFileExporter({ dir: path.join(ctx.hostEnv.userDataDir, 'logs'), level })
    )
  }
}

export default logHostPlugin
