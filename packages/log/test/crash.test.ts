import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCrashLog, installCrashHandlers } from '@nide/log/crash'

const dirs: string[] = []
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-crash-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('crash 日志', () => {
  it('每次启动一个文件，记录名字、消息与堆栈', () => {
    const dir = tempDir()
    const log = createCrashLog({ dir, startedAt: new Date(2026, 10, 28, 9, 0, 0) })

    log.record(new TypeError('炸了'), 'host')

    expect(path.basename(log.path)).toBe('crash-20261128-090000.log')
    const content = fs.readFileSync(log.path, 'utf8')
    expect(content).toContain('[host] TypeError: 炸了')
    expect(content).toContain('at ')
  })

  it('非 Error 也能记录（JSON 或字符串）', () => {
    const dir = tempDir()
    const log = createCrashLog({ dir, startedAt: new Date(2026, 10, 28, 9, 0, 0) })
    log.record({ code: 42 })
    expect(fs.readFileSync(log.path, 'utf8')).toContain('{"code":42}')
  })

  it('只保留最近 keepFiles 个 crash 文件', () => {
    const dir = tempDir()
    for (const name of ['crash-20260101-000000.log', 'crash-20260102-000000.log']) {
      fs.writeFileSync(path.join(dir, name), 'old\n', 'utf8')
    }

    const log = createCrashLog({ dir, keepFiles: 2, startedAt: new Date(2026, 0, 3, 0, 0, 0) })
    log.record(new Error('boom'))

    const files = fs.readdirSync(dir).sort()
    expect(files).toEqual(['crash-20260102-000000.log', 'crash-20260103-000000.log'])
  })
})

describe('installCrashHandlers', () => {
  it('装上并卸载两个处理器，记录后调用注入的 exit', () => {
    const dir = tempDir()
    const log = createCrashLog({ dir, startedAt: new Date(2026, 10, 28, 9, 0, 0) })
    const exits: number[] = []

    const beforeException = process.listenerCount('uncaughtException')
    const beforeRejection = process.listenerCount('unhandledRejection')
    const dispose = installCrashHandlers(log, { exit: (code) => exits.push(code) })
    expect(process.listenerCount('uncaughtException')).toBe(beforeException + 1)
    expect(process.listenerCount('unhandledRejection')).toBe(beforeRejection + 1)

    // 直接取刚注册的处理器来调用，避免真的触发进程级事件
    const listeners = process.listeners('uncaughtException')
    const handler = listeners[listeners.length - 1] as (error: unknown) => void
    handler(new Error('handler ran'))

    expect(exits).toEqual([1])
    expect(fs.readFileSync(log.path, 'utf8')).toContain('handler ran')

    dispose()
    expect(process.listenerCount('uncaughtException')).toBe(beforeException)
    expect(process.listenerCount('unhandledRejection')).toBe(beforeRejection)
  })
})
