/**
 * 日志的纯规则：级别与一行文本的格式。
 *
 * 三个进程（host / 主进程 / 渲染进程）都用同一份格式化，否则同一件事在日志里会像两件事。
 * 这里不碰 `console`、不读配置 —— 写到哪里由 `log` 能力决定（ADR 0016）。
 */

/** 日志级别，从高到低。 */
export type LogLevel = 'error' | 'warn' | 'info' | 'debug'

/** 所有合法级别，顺序即"从高到低"的过滤优先级。 */
export const LOG_LEVELS: readonly LogLevel[] = ['error', 'warn', 'info', 'debug']

/** 没有配置时的默认级别。 */
export const DEFAULT_LOG_LEVEL: LogLevel = 'info'

/**
 * 把外部输入（环境变量、偏好文件）解析成日志级别。
 *
 * @param value - 任意值；大小写不敏感
 * @returns 合法级别；无法识别时返回 {@link DEFAULT_LOG_LEVEL}（不抛错）
 */
export function parseLogLevel(value: unknown): LogLevel {
  if (typeof value !== 'string') return DEFAULT_LOG_LEVEL
  const normalized = value.trim().toLowerCase()
  return (LOG_LEVELS as readonly string[]).includes(normalized)
    ? (normalized as LogLevel)
    : DEFAULT_LOG_LEVEL
}

/** 一行日志的结构化输入。 */
export interface LogEntry {
  /** 发生时间 */
  at: Date
  /** 级别 */
  level: LogLevel
  /** 来源（模块名），例如 `host` / `main` / `renderer` */
  scope: string
  /** 文本；不包含密钥（ADR 0016） */
  text: string
}

/**
 * 把一条日志格式化成单行文本。
 *
 * 形状固定为 `<ISO 时间> <级别> [<来源>] <文本>`：级别左对齐到 5 列，方便肉眼对齐；
 * 时间是 ISO 8601（含毫秒与时区），排序与跨时区比较都正确。
 *
 * 纯函数，不读当前时间（`at` 由调用方给），所以测试里可以断言确定的字符串。
 *
 * @param entry - 结构化日志
 * @returns 单行文本，不含换行
 */
export function formatLogLine(entry: LogEntry): string {
  return `${entry.at.toISOString()} ${entry.level.toUpperCase().padEnd(5)} [${entry.scope}] ${entry.text}`
}
