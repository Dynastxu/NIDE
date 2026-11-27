import { describe, expect, it } from 'vitest'
import type { LogLevel } from '@nide/core/log/format.ts'
import { formatArgs, renderLine, shouldEmit, type LogMessageLike } from '@nide/log'

/** 造一条消息。 */
function message(
  type: LogLevel,
  args: readonly unknown[] = ['hello'],
  name = 'host'
): LogMessageLike {
  return { ts: Date.UTC(2026, 10, 27, 14, 30, 0, 123), name, type, level: weight(type), args }
}

/** 级别名 → 数值（与 Cordis 一致）。 */
function weight(type: LogLevel): number {
  return { error: 0, warn: 1, info: 2, debug: 3 }[type]
}

describe('shouldEmit', () => {
  it('阈值之下才输出：info 不含 debug', () => {
    expect(shouldEmit(message('error'), 'info')).toBe(true)
    expect(shouldEmit(message('debug'), 'info')).toBe(false)
    expect(shouldEmit(message('warn'), 'warn')).toBe(true)
    expect(shouldEmit(message('info'), 'warn')).toBe(false)
  })
})

describe('formatArgs', () => {
  it('字符串原样、对象 JSON、Error 取 name + message', () => {
    expect(formatArgs(['a', 1, true])).toBe('a 1 true')
    expect(formatArgs([{ x: 1 }])).toBe('{"x":1}')
    expect(formatArgs([new TypeError('坏了')])).toBe('TypeError: 坏了')
  })

  it('循环引用不抛错', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(() => formatArgs([circular])).not.toThrow()
  })
})

describe('renderLine', () => {
  it('与 core 的格式一致：ISO 时间 + 级别 + 来源 + 文本', () => {
    expect(renderLine(message('info', ['ready']))).toBe(
      '2026-11-27T14:30:00.123Z INFO  [host] ready'
    )
  })
})
