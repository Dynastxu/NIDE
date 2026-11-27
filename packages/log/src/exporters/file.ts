import fs from 'node:fs'
import path from 'node:path'
import type { LogLevel } from '@nide/core/log/format.ts'
import { renderLine, shouldEmit, type LogExporter, type LogMessageLike } from '../message.ts'

/** 文件 exporter 的选项。 */
export interface FileExporterOptions {
  /** 日志目录；不存在会创建 */
  dir: string
  /** 输出阈值，默认 `info` */
  level?: LogLevel
  /** 保留天数，默认 7；更早的 `nide-YYYYMMDD.log` 会被删掉 */
  keepDays?: number
  /** 取当前时间（测试注入用），默认 `new Date()` */
  now?: () => Date
}

/** 文件名形如 `nide-20261127.log`。 */
const FILE_PATTERN = /^nide-(\d{8})\.log$/

/**
 * 创建文件 exporter。
 *
 * 行为：
 * - 按天分文件（`nide-YYYYMMDD.log`），追加写入；
 * - 首次写入前清理超过 `keepDays` 的文件；
 * - **写盘失败不抛错**：日志本身不能把应用搞崩，失败只在控制台警告一次。
 *
 * @param options - 目录、阈值、保留天数
 * @returns exporter
 */
export function createFileExporter(options: FileExporterOptions): LogExporter {
  const level = options.level ?? 'info'
  const keepDays = options.keepDays ?? 7
  const now = options.now ?? (() => new Date())
  let prepared = false
  let warned = false

  const ensureDir = (): void => {
    if (prepared) return
    fs.mkdirSync(options.dir, { recursive: true })
    prune(options.dir, keepDays, now())
    prepared = true
  }

  return {
    export(message: LogMessageLike): void {
      if (!shouldEmit(message, level)) return
      try {
        ensureDir()
        const file = path.join(options.dir, fileNameOf(now()))
        fs.appendFileSync(file, `${renderLine(message)}\n`, 'utf8')
      } catch (error) {
        if (!warned) {
          warned = true
          console.warn(`[nide/log] 写日志文件失败：${String(error)}`)
        }
      }
    }
  }
}

/**
 * 当前日期对应的文件名。
 *
 * @param date - 时间
 * @returns `nide-YYYYMMDD.log`（本地时区）
 */
export function fileNameOf(date: Date): string {
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `nide-${year}${month}${day}.log`
}

/**
 * 删掉超过保留天数的日志文件。
 *
 * 只认 `nide-YYYYMMDD.log` 这一种名字；其它文件一律不动。
 *
 * @param dir - 日志目录
 * @param keepDays - 保留天数
 * @param today - 今天
 * @returns 删掉的文件数
 */
export function prune(dir: string, keepDays: number, today: Date): number {
  let removed = 0
  const cutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  cutoff.setDate(cutoff.getDate() - keepDays)

  for (const name of fs.readdirSync(dir)) {
    const match = FILE_PATTERN.exec(name)
    if (!match) continue
    const date = parseCompactDate(match[1] as string)
    if (!date || date >= cutoff) continue
    try {
      fs.rmSync(path.join(dir, name), { force: true })
      removed += 1
    } catch {
      // 删不掉就算了：下一次导出还会再试
    }
  }
  return removed
}

/**
 * `20261127` → `Date`（本地时区零点）。
 *
 * @param compact - 8 位日期
 * @returns 日期；格式不对时返回 `null`
 */
function parseCompactDate(compact: string): Date | null {
  if (compact.length !== 8) return null
  const year = Number(compact.slice(0, 4))
  const month = Number(compact.slice(4, 6))
  const day = Number(compact.slice(6, 8))
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  return new Date(year, month - 1, day)
}
