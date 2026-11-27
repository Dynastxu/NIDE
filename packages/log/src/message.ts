import { formatLogLine, type LogLevel } from '@nide/core/log/format.ts'

/**
 * 日志消息的形状与格式化。
 *
 * 这里的类型是**结构化**的：Cordis 的 `Message` 有 `sn / ts / name / type / level / args`，
 * 我们只依赖其中需要的字段，因此不需要 import cordis 就能写 exporter，
 * 测试里也可以直接造消息。
 */

/** 一条日志消息（Cordis `Message` 的最小子集）。 */
export interface LogMessageLike {
  /** 时间戳（Unix 毫秒） */
  ts: number
  /** 来源模块名 */
  name: string
  /** 级别名 */
  type: LogLevel
  /** 级别数值：error=0、warn=1、info=2、debug=3（越小越严重） */
  level: number
  /** 格式化参数；第一个通常是格式串或文本 */
  args: readonly unknown[]
}

/** exporter 的形状（Cordis `Exporter` 的最小子集）。 */
export interface LogExporter {
  /**
   * 收到一条消息。
   *
   * @param message - 结构化日志
   */
  export(message: LogMessageLike): void
}

/** 级别 → 数值（越小越严重，与 Cordis 一致）。 */
export const LEVEL_WEIGHT: Readonly<Record<LogLevel, number>> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3
}

/**
 * 判断一条消息是否达到输出阈值。
 *
 * @param message - 结构化日志
 * @param threshold - 配置的级别；`info` 表示输出 error / warn / info
 * @returns 达到阈值时为 `true`
 */
export function shouldEmit(message: LogMessageLike, threshold: LogLevel): boolean {
  return message.level <= LEVEL_WEIGHT[threshold]
}

/**
 * 把参数拼成一行文本。
 *
 * 规则（与 `core` 的 `formatLogLine` 配合）：
 * - 字符串原样保留；数字 / 布尔 `String()`；
 * - `Error` 取 `name: message`；
 * - 对象尝试 `JSON.stringify`，失败（循环引用）时退回 `String()`。
 *
 * @param args - `message.args`
 * @returns 单行文本，不含换行
 */
export function formatArgs(args: readonly unknown[]): string {
  return args.map(stringify).join(' ')
}

/**
 * 单个参数 → 文本。
 *
 * @param value - 任意参数
 * @returns 文本
 */
function stringify(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return `${value.name}: ${value.message}`
  if (typeof value === 'object' && value !== null) {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

/**
 * 把一条消息渲染成一行（`core` 的格式 + 参数拼接）。
 *
 * @param message - 结构化日志
 * @returns 单行文本
 */
export function renderLine(message: LogMessageLike): string {
  return formatLogLine({
    at: new Date(message.ts),
    level: message.type,
    scope: message.name,
    text: formatArgs(message.args)
  })
}
