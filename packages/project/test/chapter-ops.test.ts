import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ProjectService } from '../src/service.ts'

const dirs: string[] = []

/** 每个用例一个临时目录。 */
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-project-chapter-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** 造一个已打开的空项目 + 一章。 */
function setup(): { svc: ProjectService; root: string; id: string; name: string } {
  const root = path.join(tempDir(), 'book')
  const svc = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
  svc.create(root)
  const created = svc.createChapter()
  if (!created.ok) throw new Error('createChapter failed')
  return { svc, root, id: created.chapter.id, name: created.chapter.name }
}

describe('ProjectService.renameChapter', () => {
  it('重命名：.md 与 .yaml 一起改名，yaml 里的 name 也更新，id 不变', () => {
    const { svc, root, id } = setup()
    const oldDir = path.join(root, 'chapter')

    const result = svc.renameChapter(id, '  新章节  ')
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.chapter.name).toBe('新章节')
    expect(result.chapter.id).toBe(id)
    expect(fs.existsSync(path.join(oldDir, '未命名章节.md'))).toBe(false)
    expect(fs.existsSync(path.join(oldDir, '未命名章节.yaml'))).toBe(false)
    expect(fs.existsSync(path.join(oldDir, '新章节.md'))).toBe(true)
    expect(fs.readFileSync(path.join(oldDir, '新章节.yaml'), 'utf8')).toContain('新章节')

    const scan = svc.scan()
    expect(scan?.errors).toEqual([])
    expect(scan?.chapters[0]).toMatchObject({ kind: 'chapter', id, name: '新章节' })
  })

  it('重名 / 非法名字都拒绝，原文件不动', () => {
    const { svc, root } = setup()
    const second = svc.createChapter()
    if (!second.ok) throw new Error('createChapter failed')

    expect(svc.renameChapter(second.chapter.id, '未命名章节')).toEqual({
      ok: false,
      reason: 'name-taken'
    })
    for (const bad of ['', '   ', 'a/b', 'a\\b', 'chapter', 'x.', 'a:b']) {
      expect(svc.renameChapter(second.chapter.id, bad)).toMatchObject({
        ok: false,
        reason: 'invalid-name'
      })
    }
    expect(fs.existsSync(path.join(root, 'chapter', '未命名章节 2.md'))).toBe(true)
    expect(fs.existsSync(path.join(root, 'chapter', '未命名章节 2.yaml'))).toBe(true)
  })

  it('名字没变时直接成功，不报错', () => {
    const { svc, id, name } = setup()
    const result = svc.renameChapter(id, name)
    expect(result).toMatchObject({ ok: true, chapter: { name, id } })
  })

  it('找不到章节 / 没有打开项目时返回对应原因', () => {
    const { svc } = setup()
    expect(svc.renameChapter('no-such-id', 'x')).toEqual({ ok: false, reason: 'not-found' })
    const fresh = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
    expect(fresh.renameChapter('x', 'y')).toEqual({ ok: false, reason: 'no-project' })
  })
})

describe('ProjectService.deleteChapter', () => {
  it('删除：.md 与同名 .yaml 一起删掉，扫描不到它', () => {
    const { svc, root, id } = setup()
    const result = svc.deleteChapter(id)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.deleted.id).toBe(id)
    expect(fs.readdirSync(path.join(root, 'chapter'))).toEqual([])
    expect(svc.scan()?.chapters).toEqual([])
  })

  it('找不到章节 / 没有打开项目时返回对应原因', () => {
    const { svc } = setup()
    expect(svc.deleteChapter('no-such-id')).toEqual({ ok: false, reason: 'not-found' })
    const fresh = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
    expect(fresh.deleteChapter('x')).toEqual({ ok: false, reason: 'no-project' })
  })
})
