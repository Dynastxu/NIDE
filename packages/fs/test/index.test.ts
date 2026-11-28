import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { appendLine, ensureDir, exists, readJson, removeFile, writeJsonAtomic } from '@nide/fs'

const dirs: string[] = []
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-fs-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('readJson', () => {
  it('文件不存在时返回 fallback，并把错误交给回调', () => {
    const file = path.join(tempDir(), 'missing.json')
    let called = false
    const value = readJson(file, { list: [] }, () => {
      called = true
    })
    expect(value).toEqual({ list: [] })
    expect(called).toBe(true)
  })

  it('内容坏掉时返回 fallback，不抛', () => {
    const dir = tempDir()
    const file = path.join(dir, 'broken.json')
    fs.writeFileSync(file, '{ not json', 'utf8')
    expect(() => readJson(file, 42)).not.toThrow()
    expect(readJson(file, 42)).toBe(42)
  })

  it('读得回来', () => {
    const file = path.join(tempDir(), 'ok.json')
    fs.writeFileSync(file, '{"a":1}', 'utf8')
    expect(readJson(file, null)).toEqual({ a: 1 })
  })
})

describe('writeJsonAtomic', () => {
  it('写出缩进 JSON，父目录自动创建', () => {
    const file = path.join(tempDir(), 'nested', 'data.json')
    writeJsonAtomic(file, { a: 1 })
    expect(fs.readFileSync(file, 'utf8')).toBe('{\n  "a": 1\n}\n')
  })

  it('覆盖写不留临时文件', () => {
    const dir = tempDir()
    const file = path.join(dir, 'data.json')
    writeJsonAtomic(file, { a: 1 })
    writeJsonAtomic(file, { a: 2 })
    expect(readJson(file, null)).toEqual({ a: 2 })
    expect(fs.readdirSync(dir)).toEqual(['data.json'])
  })
})

describe('appendLine / ensureDir / exists / removeFile', () => {
  it('追加行自动补换行', () => {
    const file = path.join(tempDir(), 'log.txt')
    appendLine(file, 'one')
    appendLine(file, 'two')
    expect(fs.readFileSync(file, 'utf8')).toBe('one\ntwo\n')
  })

  it('ensureDir 递归创建，重复调用不报错', () => {
    const dir = path.join(tempDir(), 'a', 'b', 'c')
    ensureDir(dir)
    ensureDir(dir)
    expect(exists(dir)).toBe(true)
  })

  it('removeFile 对不存在的文件静默', () => {
    expect(() => removeFile(path.join(tempDir(), 'nope'))).not.toThrow()
  })
})
