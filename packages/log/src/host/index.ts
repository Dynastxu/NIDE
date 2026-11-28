import path from 'node:path'
import process from 'node:process'
import type { Context } from 'cordis'
// 只为把 `@nide/host` 的 `declare module 'cordis'` 带进编译单元（`ctx.host` 的类型来源）
import type {} from '@nide/host'
import { parseLogLevel, type LogLevel } from '@nide/core/log/format.ts'
import { createCrashLog, installCrashHandlers } from '../crash.ts'
import { createConsoleExporter } from '../exporters/console.ts'
import { createFileExporter } from '../exporters/file.ts'

/**
 * host 半：控制台 + 普通日志文件 + crash 日志。
 *
 * 文件落在 `<userData>/logs/`（`ctx.host.env.userDataDir` 由 `@nide/host` 提供）：
 * - `nide-<启动时间戳>.log` —— 本次运行的日志；
 * - `crash-<启动时间戳>.log` —— 未捕获异常 / 未处理的 rejection。
 *
 * 两者都按**文件数**保留（默认 20），不是按天。
 */

/** host 半的选项。 */
export interface LogHostOptions {
  /** 输出阈值；默认读 `NIDE_LOG_LEVEL`，再回落 `info` */
  level?: LogLevel
  /** 保留多少个日志文件；默认读 `NIDE_LOG_KEEP`，再回落 20 */
  keepFiles?: number
  /** 是否安装 crash 处理器，默认 `true`（测试里关掉） */
  crashHandlers?: boolean
}

/**
 * 读保留数量：环境变量 → 默认值。
 *
 * @param value - `NIDE_LOG_KEEP` 的原始值
 * @returns 正整数；无法解析时返回 `20`
 */
function readKeepFiles(value: string | undefined): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 20
}

/**
 * 创建 host 侧的日志插件。
 *
 * @param options - 阈值、保留数量、是否装 crash 处理器
 * @returns Cordis 插件（`inject: ['host']`）
 */
export function createLogHostPlugin(options: LogHostOptions = {}): {
  name: string
  inject: ['host']
  apply: (ctx: Context) => void
} {
  return {
    name: 'nide:log:host',
    inject: ['host'],

    /**
     * 装上 exporter（与 crash 处理器）。
     *
     * @param ctx - 宿主上下文（`ctx.host` 由 `@nide/host` 提供）
     */
    apply(ctx: Context): void {
      const level = options.level ?? parseLogLevel(process.env.NIDE_LOG_LEVEL)
      const keepFiles = options.keepFiles ?? readKeepFiles(process.env.NIDE_LOG_KEEP)
      const dir = path.join(ctx.host.env.userDataDir, 'logs')

      ctx.logger.exporter(createConsoleExporter({ level }))
      ctx.logger.exporter(createFileExporter({ dir, level, keepFiles }))

      if (options.crashHandlers !== false) {
        installCrashHandlers(createCrashLog({ dir, keepFiles }))
      }
    }
  }
}

/** 默认的 host 插件：读环境变量，装 crash 处理器。 */
export const logHostPlugin = createLogHostPlugin()

export default logHostPlugin
