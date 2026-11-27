import { describe, expect, it } from 'vitest'
import { DEFAULT_LOG_LEVEL, formatLogLine, parseLogLevel } from '@nide/core/log/format.ts'

describe('parseLogLevel', () => {
  it('识别四种级别，大小写不敏感', () => {
    expect(parseLogLevel('DEBUG')).toBe('debug')
    expect(parseLogLevel(' warn ')).toBe('warn')
  })

  it('无法识别时回落到默认级别', () => {
    expect(parseLogLevel('verbose')).toBe(DEFAULT_LOG_LEVEL)
    expect(parseLogLevel(undefined)).toBe(DEFAULT_LOG_LEVEL)
  })
})

describe('formatLogLine', () => {
  it('形状固定，级别左对齐到 5 列', () => {
    const line = formatLogLine({
      at: new Date('2026-11-27T14:30:00.123Z'),
      level: 'info',
      scope: 'host',
      text: 'ready'
    })
    expect(line).toBe('2026-11-27T14:30:00.123Z INFO  [host] ready')
  })

  it('不产生换行（一条日志一行）', () => {
    const line = formatLogLine({
      at: new Date('2026-11-27T00:00:00.000Z'),
      level: 'error',
      scope: 'renderer',
      text: 'failed'
    })
    expect(line).not.toContain('\n')
  })
})
