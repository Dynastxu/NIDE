import fs from 'node:fs'
import path from 'node:path'
import type { LogLevel } from '@nide/core/log/format.ts'
import { renderLine, shouldEmit, type LogExporter, type LogMessageLike } from '../message.ts'

/** 文件 exporter 的选项。 */
export interface FileExporterOptions {
  /** 日志目录；不存在会创建 */
  dir: string
  /** 文件名前缀，默认 `nide`（crash 日志用 `crash`） */
  prefix?: string
  /** 输出阈值，默认 `info` */
  level?: LogLevel
  /** 保留多少个文件，默认 20；超出后删最旧的 */
  keepFiles?: number
  /** 进程启动时间；文件名用它，默认 `new Date()` */
  startedAt?: Date
}

/** 文件 exporter，额外带一个"我写到哪个文件"的属性。 */
export interface FileLogExporter extends LogExporter {
  /** 本次启动对应的日志文件绝对路径 */
  readonly path: string
}

/** 文件名形如 `nide-20261128-001430.log`（启动时间戳，精确到秒）。 */
const FILE_PATTERN = /^([a-z0-9-]+)-(\d{8})-(\d{6})\.log$/

/**
 * 创建文件 exporter。
 *
 * 关键决定：**文件名用进程启动时间戳，而不是日期**。按天分文件时，同一天启动多次会把
 * 几次运行的日志混在一个文件里，排障时分不清哪段属于哪次启动。
 *
 * 行为：
 * - 每次启动一个文件：`<prefix>-YYYYMMDD-HHmmss.log`；
 * - 只保留最近 `keepFiles` 个同前缀文件（按文件名里的时间排序），超出的删掉；
 * - **写盘失败不抛错**：日志自己不能把应用搞崩，失败只警告一次。
 *
 * @param options - 目录、前缀、阈值、保留数量
 * @returns exporter，附带本次日志文件路径
 */
export function createFileExporter(options: FileExporterOptions): FileLogExporter {
  const prefix = options.prefix ?? 'nide'
  const level = options.level ?? 'info'
  const keepFiles = Math.max(1, options.keepFiles ?? 20)
  const filePath = path.join(options.dir, fileNameOf(prefix, options.startedAt ?? new Date()))
  let prepared = false
  let warned = false

  const ensureDir = (): void => {
    if (prepared) return
    fs.mkdirSync(options.dir, { recursive: true })
    // 本次文件可能已经存在（同一秒重启），存在就不占额外名额
    const budget = keepFiles - (fs.existsSync(filePath) ? 0 : 1)
    pruneFiles(options.dir, prefix, Math.max(1, budget))
    prepared = true
  }

  return {
    path: filePath,
    export(message: LogMessageLike): void {
      if (!shouldEmit(message, level)) return
      try {
        ensureDir()
        fs.appendFileSync(filePath, `${renderLine(message)}\n`, 'utf8')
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
 * 启动时间戳对应的文件名。
 *
 * @param prefix - 前缀（`nide` / `crash`）
 * @param date - 启动时间（本地时区）
 * @returns `<prefix>-YYYYMMDD-HHmmss.log`
 */
export function fileNameOf(prefix: string, date: Date): string {
  const stamp = [String(date.getFullYear()), pad(date.getMonth() + 1), pad(date.getDate())].join('')
  const clock = [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('')
  return `${prefix}-${stamp}-${clock}.log`
}

/**
 * 两位补零。
 *
 * @param value - 数字
 * @returns 至少两位的字符串
 */
function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * 只保留最近 `keepFiles` 个同前缀日志。
 *
 * 按文件名里的时间戳排序（名字本身可比较），删掉更早的；别的文件一律不动。
 *
 * @param dir - 日志目录
 * @param prefix - 前缀
 * @param keepFiles - 保留数量
 * @returns 删掉的文件数
 */
export function pruneFiles(dir: string, prefix: string, keepFiles: number): number {
  const matched: string[] = []
  for (const name of fs.readdirSync(dir)) {
    const match = FILE_PATTERN.exec(name)
    if (match && match[1] === prefix) matched.push(name)
  }

  matched.sort()
  const overflow = matched.length - keepFiles
  if (overflow <= 0) return 0

  let removed = 0
  for (const name of matched.slice(0, overflow)) {
    try {
      fs.rmSync(path.join(dir, name), { force: true })
      removed += 1
    } catch {
      // 删不掉就算了：下一次启动还会再试
    }
  }
  return removed
}
