import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PROJECT_CONFIG,
  parseProjectConfig,
  resolveProjectPaths,
  serializeProjectConfig
} from '@nide/project'
import path from 'node:path'

describe('parseProjectConfig', () => {
  it('空文件给默认值', () => {
    expect(parseProjectConfig(null)).toEqual({ ok: true, config: DEFAULT_PROJECT_CONFIG })
  })

  it('读回五个键（含 snake_case）', () => {
    const result = parseProjectConfig({
      chapter: 'chapter/',
      compendium: '图鉴/',
      outline: 'OUTLINE.md',
      agents: 'CLAUDE.md',
      writing_style: 'STYLE.md'
    })
    expect(result).toEqual({
      ok: true,
      config: {
        chapter: 'chapter/',
        compendium: '图鉴/',
        outline: 'OUTLINE.md',
        agents: 'CLAUDE.md',
        writingStyle: 'STYLE.md'
      }
    })
  })

  it('未知键算错误', () => {
    const result = parseProjectConfig({ nope: 'x' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[0]).toContain('未知键 nope')
  })

  it('绝对路径与盘符被拒', () => {
    expect(parseProjectConfig({ chapter: 'D:\\book\\chapter' }).ok).toBe(false)
    expect(parseProjectConfig({ chapter: '/book/chapter' }).ok).toBe(false)
  })

  it('.. 被拒', () => {
    const result = parseProjectConfig({ chapter: '../outside' })
    expect(result.ok).toBe(false)
  })

  it('非字符串被拒', () => {
    expect(parseProjectConfig({ chapter: 42 }).ok).toBe(false)
  })
})

describe('serializeProjectConfig / resolveProjectPaths', () => {
  it('序列化回 YAML 键名', () => {
    expect(serializeProjectConfig(DEFAULT_PROJECT_CONFIG)).toEqual({
      chapter: 'chapter/',
      compendium: 'compendium/',
      outline: 'OUTLINE.md',
      agents: 'AGENTS.md',
      writing_style: 'WRITING-STYLE.md'
    })
  })

  it('解析成绝对路径', () => {
    const root = path.resolve('/tmp/book')
    const paths = resolveProjectPaths(root, DEFAULT_PROJECT_CONFIG)
    expect(paths.chapterDir).toBe(path.join(root, 'chapter'))
    expect(paths.styleFile).toBe(path.join(root, 'WRITING-STYLE.md'))
  })
})
