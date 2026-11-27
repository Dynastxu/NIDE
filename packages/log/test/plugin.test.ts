import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { LogExporter, LogMessageLike } from '@nide/log'
import logHostPlugin, { type LogHostContext } from '@nide/log/host'
import { createLogClientPlugin, type LogClientContext } from '@nide/log/client'

/** 造一个只收集 exporter 的 logger。 */
function fakeLogger(): {
  logger: { exporter: (exporter: LogExporter) => void }
  exporters: LogExporter[]
} {
  const exporters: LogExporter[] = []
  return {
    logger: { exporter: (exporter) => exporters.push(exporter) },
    exporters
  }
}

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-log-plugin-'))
  dirs.push(dir)
  return dir
}

function message(text = 'hello'): LogMessageLike {
  return { ts: Date.now(), name: 'host', type: 'info', level: 2, args: [text] }
}

describe('host 半', () => {
  it('装上控制台与文件两个 exporter，文件落在 <userData>/logs', () => {
    const userDataDir = tempDir()
    const { logger, exporters } = fakeLogger()
    const ctx: LogHostContext = { logger, hostEnv: { userDataDir } }

    logHostPlugin.apply(ctx)
    expect(exporters).toHaveLength(2)

    for (const exporter of exporters) exporter.export(message('written'))
    const files = fs.readdirSync(path.join(userDataDir, 'logs'))
    expect(files).toHaveLength(1)
    expect(files[0]).toMatch(/^nide-\d{8}\.log$/)
  })
})

describe('client 半', () => {
  it('默认只装控制台一个 exporter', () => {
    const { logger, exporters } = fakeLogger()
    createLogClientPlugin().apply({ logger } satisfies LogClientContext)
    expect(exporters).toHaveLength(1)
  })

  it('给了 sink 就多一个出口，内容带级别与来源', () => {
    const { logger, exporters } = fakeLogger()
    const lines: string[] = []
    createLogClientPlugin({ sink: (line) => lines.push(line) }).apply({ logger })

    expect(exporters).toHaveLength(2)
    exporters[1]?.export(message('forwarded'))
    expect(lines[0]).toContain('forwarded')
    expect(lines[0]).toContain('INFO')
  })
})
