import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileNameOf, pruneFiles } from './exporters/file.ts'

/**
 * crash 日志。
 *
 * 与普通日志分开的原因：普通日志是"应用在做什么"（info/debug 为主），crash 日志是
 * "它怎么死的"（未捕获异常、未处理的 rejection，带完整堆栈）。混在一起会被普通日志淹没，
 * 用户报障时也难找。
 *
 * 每次启动一个文件：`crash-YYYYMMDD-HHmmss.log`，与普通日志同一个目录、同一套保留策略。
 */

/** crash 日志的选项。 */
export interface CrashLogOptions {
  /** 目录；不存在会创建 */
  dir: string
  /** 保留多少个 crash 文件，默认 20 */
  keepFiles?: number
  /** 进程启动时间，默认 `new Date()` */
  startedAt?: Date
}

/** crash 日志句柄。 */
export interface CrashLog {
  /** 本次启动的 crash 文件绝对路径 */
  readonly path: string
  /**
   * 记录一次崩溃。
   *
   * @param error - 抛出来的东西（`Error` 或任意值）
   * @param scope - 出事的模块名，默认 `host`
   */
  record(error: unknown, scope?: string): void
}

/**
 * 创建 crash 日志。
 *
 * 写入失败一律吞掉：崩溃处理路径里不能再抛错。
 *
 * @param options - 目录与保留数量
 * @returns 句柄；`record` 追加一条带堆栈的记录
 */
export function createCrashLog(options: CrashLogOptions): CrashLog {
  const keepFiles = Math.max(1, options.keepFiles ?? 20)
  const startedAt = options.startedAt ?? new Date()
  const filePath = path.join(options.dir, fileNameOf('crash', startedAt))
  let prepared = false

  return {
    path: filePath,
    record(error: unknown, scope = 'host'): void {
      try {
        if (!prepared) {
          fs.mkdirSync(options.dir, { recursive: true })
          const budget = keepFiles - (fs.existsSync(filePath) ? 0 : 1)
          pruneFiles(options.dir, 'crash', Math.max(1, budget))
          prepared = true
        }
        const at = new Date().toISOString()
        fs.appendFileSync(filePath, `${at} [${scope}] ${describe(error)}\n\n`, 'utf8')
      } catch {
        // 崩溃路径里不能再崩
      }
    }
  }
}

/**
 * 把错误渲染成"名字 + 消息 + 堆栈"。
 *
 * @param error - 抛出来的东西
 * @returns 多行文本（堆栈缺失时只有一行）
 */
function describe(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}${error.stack ? `\n${error.stack}` : ''}`
  }
  if (typeof error === 'object' && error !== null) {
    try {
      return JSON.stringify(error)
    } catch {
      return String(error)
    }
  }
  return String(error)
}

/** 安装 crash 处理器时能注入的行为。 */
export interface CrashHandlerOptions {
  /**
   * 记录完之后做什么，默认 `process.exit(1)`。
   *
   * 测试里传一个空函数即可，避免把测试进程杀掉。
   */
  exit?: (code: number) => void
  /** 来源名，默认 `host` */
  scope?: string
}

/**
 * 装上 `uncaughtException` / `unhandledRejection` 处理器。
 *
 * 注意：装上之后就**接管**了默认行为，所以记录完必须退出（否则进程会带着不干净的状态
 * 继续跑）。返回值用来卸载。
 *
 * @param log - crash 日志句柄
 * @param options - 退出行为
 * @returns 卸载函数
 */
export function installCrashHandlers(log: CrashLog, options: CrashHandlerOptions = {}): () => void {
  const exit = options.exit ?? ((code: number) => process.exit(code))
  const scope = options.scope ?? 'host'

  const onException = (error: unknown): void => {
    log.record(error, scope)
    exit(1)
  }
  const onRejection = (reason: unknown): void => {
    log.record(reason, `${scope}:unhandledRejection`)
    exit(1)
  }

  process.on('uncaughtException', onException)
  process.on('unhandledRejection', onRejection)

  return () => {
    process.off('uncaughtException', onException)
    process.off('unhandledRejection', onRejection)
  }
}
