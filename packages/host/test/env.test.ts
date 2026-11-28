import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveHostEnvironment } from '@nide/host'

const base = {
  home: path.join(os.tmpdir(), 'nide-home'),
  userDataDir: path.join(os.tmpdir(), 'nide-userdata'),
  appRoot: path.join(os.tmpdir(), 'nide-app')
}

describe('resolveHostEnvironment', () => {
  it('profile 目录由 home 派生，isDev 默认 false', () => {
    const env = resolveHostEnvironment(base)
    expect(env.home).toBe(path.resolve(base.home))
    expect(env.profileDir).toBe(path.join(path.resolve(base.home), 'profile'))
    expect(env.isDev).toBe(false)
  })

  it('去掉末尾分隔符', () => {
    const env = resolveHostEnvironment({ ...base, home: `${base.home}${path.sep}` })
    expect(env.home.endsWith(path.sep)).toBe(false)
  })

  it('盘符根保留分隔符（C:\\ 不是 C:）', () => {
    if (path.sep !== '\\') return
    const env = resolveHostEnvironment({ ...base, home: 'C:\\' })
    expect(env.home).toBe('C:\\')
  })

  it('isDev 可以显式给', () => {
    expect(resolveHostEnvironment({ ...base, isDev: true }).isDev).toBe(true)
  })

  it('不碰磁盘：解析不创建目录', () => {
    const home = path.join(os.tmpdir(), `nide-absent-${Date.now()}`)
    resolveHostEnvironment({ ...base, home })
    expect(fs.existsSync(home)).toBe(false)
  })
})
