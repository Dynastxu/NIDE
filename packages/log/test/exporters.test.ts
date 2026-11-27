import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { LogLevel } from '@nide/core/log/format.ts'
import { createConsoleExporter, type LogMessageLike } from '@nide/log'
// 文件 exporter 只给 host 用，故意不在根入口导出（见 AGENTS.md 第 2 条）
import { createFileExporter, fileNameOf, pruneFiles } from '../src/exporters/file.ts'

/** 造一条消息。 */
function message(type: LogLevel, text = 'hello'): LogMessageLike {
  return {
    ts: Date.UTC(2026, 10, 27, 14, 30, 0, 123),
    name: 'host',
    type,
    level: { error: 0, warn: 1, info: 2, debug: 3 }[type],
    args: [text]
  }
}

/** 每个用例一个临时目录。 */
const dirs: string[] = []
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-log-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('console exporter', () => {
  it('未达阈值的消息不写', () => {
    const lines: string[] = []
    const exporter = createConsoleExporter({ level: 'info', sink: (line) => lines.push(line) })

    exporter.export(message('debug'))
    exporter.export(message('info', 'visible'))

    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('INFO')
    expect(lines[0]).toContain('visible')
  })
})

describe('fileNameOf', () => {
  it('用启动时间戳，精确到秒', () => {
    expect(fileNameOf('nide', new Date(2026, 10, 28, 0, 14, 30))).toBe('nide-20261128-001430.log')
    expect(fileNameOf('crash', new Date(2026, 0, 2, 3, 4, 5))).toBe('crash-20260102-030405.log')
  })
})

describe('file exporter', () => {
  it('文件名是启动时间戳：同一天启动两次不会混在一个文件里', () => {
    const dir = tempDir()
    const first = createFileExporter({ dir, startedAt: new Date(2026, 10, 28, 9, 0, 0) })
    const second = createFileExporter({ dir, startedAt: new Date(2026, 10, 28, 21, 30, 0) })

    first.export(message('info', 'morning'))
    second.export(message('info', 'evening'))

    expect(path.basename(first.path)).toBe('nide-20261128-090000.log')
    expect(path.basename(second.path)).toBe('nide-20261128-213000.log')
    expect(fs.readFileSync(first.path, 'utf8')).toContain('morning')
    expect(fs.readFileSync(second.path, 'utf8')).toContain('evening')
  })

  it('一行一条', () => {
    const dir = tempDir()
    const exporter = createFileExporter({ dir, startedAt: new Date(2026, 10, 27, 10, 0, 0) })

    exporter.export(message('info', 'first'))
    exporter.export(message('warn', 'second'))

    const lines = fs.readFileSync(exporter.path, 'utf8').trimEnd().split('\n')
    expect(lines).toHaveLength(2)
  })

  it('只保留最近 keepFiles 个同前缀文件', () => {
    const dir = tempDir()
    for (const name of [
      'nide-20260101-000000.log',
      'nide-20260102-000000.log',
      'nide-20260103-000000.log'
    ]) {
      fs.writeFileSync(path.join(dir, name), 'old\n', 'utf8')
    }

    const exporter = createFileExporter({
      dir,
      keepFiles: 2,
      startedAt: new Date(2026, 0, 4, 0, 0, 0)
    })
    exporter.export(message('info'))

    const files = fs.readdirSync(dir).sort()
    expect(files).toEqual(['nide-20260103-000000.log', 'nide-20260104-000000.log'])
  })

  it('其它文件不碰', () => {
    const dir = tempDir()
    const other = path.join(dir, 'notes.txt')
    fs.writeFileSync(other, 'keep me\n', 'utf8')

    const exporter = createFileExporter({ dir, startedAt: new Date(2026, 10, 27, 10, 0, 0) })
    exporter.export(message('info'))

    expect(fs.existsSync(other)).toBe(true)
  })

  it('目录不存在时自动创建', () => {
    const dir = path.join(tempDir(), 'nested', 'logs')
    const exporter = createFileExporter({ dir, startedAt: new Date(2026, 10, 27, 10, 0, 0) })
    exporter.export(message('info'))
    expect(fs.existsSync(exporter.path)).toBe(true)
  })

  it('pruneFiles 只删同前缀', () => {
    const dir = tempDir()
    for (const name of [
      'nide-20260101-000000.log',
      'nide-20260102-000000.log',
      'crash-20260101-000000.log'
    ]) {
      fs.writeFileSync(path.join(dir, name), 'x\n', 'utf8')
    }
    const removed = pruneFiles(dir, 'nide', 1)
    expect(removed).toBe(1)
    expect(fs.existsSync(path.join(dir, 'nide-20260101-000000.log'))).toBe(false)
    expect(fs.existsSync(path.join(dir, 'crash-20260101-000000.log'))).toBe(true)
  })
})
