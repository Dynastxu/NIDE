import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { LogLevel } from '@nide/core/log/format.ts'
import { createConsoleExporter, type LogMessageLike } from '@nide/log'
// 文件 exporter 只给 host 用，故意不在根入口导出（见 AGENTS.md 第 2 条）
import { createFileExporter } from '../src/exporters/file.ts'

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

describe('file exporter', () => {
  it('按天写文件，一行一条', () => {
    const dir = tempDir()
    const exporter = createFileExporter({ dir, now: () => new Date(2026, 10, 27, 10, 0, 0) })

    exporter.export(message('info', 'first'))
    exporter.export(message('warn', 'second'))

    const content = fs.readFileSync(path.join(dir, 'nide-20261127.log'), 'utf8')
    expect(content.trimEnd().split('\n')).toHaveLength(2)
    expect(content).toContain('first')
  })

  it('超过保留天数的文件会被删掉', () => {
    const dir = tempDir()
    const old = path.join(dir, 'nide-20200101.log')
    fs.writeFileSync(old, 'old\n', 'utf8')

    const exporter = createFileExporter({ dir, now: () => new Date(2026, 10, 27, 10, 0, 0) })
    exporter.export(message('info'))

    expect(fs.existsSync(old)).toBe(false)
  })

  it('其它文件不碰', () => {
    const dir = tempDir()
    const other = path.join(dir, 'notes.txt')
    fs.writeFileSync(other, 'keep me\n', 'utf8')

    const exporter = createFileExporter({ dir, now: () => new Date(2026, 10, 27, 10, 0, 0) })
    exporter.export(message('info'))

    expect(fs.existsSync(other)).toBe(true)
  })

  it('目录不存在时自动创建', () => {
    const dir = path.join(tempDir(), 'nested', 'logs')
    const exporter = createFileExporter({ dir, now: () => new Date(2026, 10, 27, 10, 0, 0) })
    exporter.export(message('info'))
    expect(fs.existsSync(path.join(dir, 'nide-20261127.log'))).toBe(true)
  })
})
