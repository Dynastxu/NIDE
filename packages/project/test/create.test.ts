import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ProjectService } from '../src/service.ts'

const dirs: string[] = []

/** 造一个临时目录（每个用例一个）。 */
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-project-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** 造一个服务（最近列表写到临时目录）。 */
function service(): ProjectService {
  return new ProjectService({ file: path.join(tempDir(), 'projects.json'), now: () => 1 })
}

describe('ProjectService.create', () => {
  it('建目录、写 project.yaml 与 .gitignore，并打开项目', () => {
    const root = path.join(tempDir(), 'book')
    const result = service().create(root)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.project.path).toBe(root)
    expect(fs.existsSync(path.join(root, '.nide', 'project.yaml'))).toBe(true)
    expect(fs.readFileSync(path.join(root, '.nide', '.gitignore'), 'utf8')).toContain('config.yaml')
    for (const dir of ['chapter', 'compendium', 'clue']) {
      expect(fs.statSync(path.join(root, dir)).isDirectory()).toBe(true)
    }
    const yaml = fs.readFileSync(path.join(root, '.nide', 'project.yaml'), 'utf8')
    expect(yaml).toContain('chapter:')
  })

  it('项目已存在时返回 exists，不覆盖', () => {
    const root = path.join(tempDir(), 'book')
    const svc = service()
    expect(svc.create(root).ok).toBe(true)

    const again = svc.create(root)
    expect(again.ok).toBe(false)
    if (again.ok) return
    expect(again.reason).toBe('exists')
    expect(fs.readdirSync(path.join(root, 'chapter'))).toEqual([])
  })

  it('建完就能扫出空结构', () => {
    const root = path.join(tempDir(), 'book')
    const svc = service()
    svc.create(root)

    expect(svc.scan()).toMatchObject({ chapters: [], compendiums: [], clues: [] })
  })
})

describe('ProjectService.createChapter', () => {
  it('新建一章：空的 .md + 同名 .yaml，扫描能认出它', () => {
    const root = path.join(tempDir(), 'book')
    const svc = service()
    svc.create(root)

    const result = svc.createChapter()
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(path.basename(result.chapter.file)).toBe('未命名章节.md')
    expect(fs.readFileSync(result.chapter.file, 'utf8')).toBe('')
    const meta = fs.readFileSync(result.chapter.metaFile, 'utf8')
    expect(meta).toContain('name: 未命名章节')
    expect(meta).toContain('id: ' + result.chapter.id)

    const scan = svc.scan()
    expect(scan?.errors).toEqual([])
    expect(scan?.chapters).toHaveLength(1)
    expect(scan?.chapters[0]).toMatchObject({ kind: 'chapter', name: '未命名章节' })
  })

  it('重名时递增后缀，id 不重复', () => {
    const svc = service()
    svc.create(path.join(tempDir(), 'book'))

    const first = svc.createChapter()
    const second = svc.createChapter()
    expect(first.ok && second.ok).toBe(true)
    if (!first.ok || !second.ok) return

    expect(first.chapter.name).toBe('未命名章节')
    expect(second.chapter.name).toBe('未命名章节 2')
    expect(first.chapter.id).not.toBe(second.chapter.id)
    expect(svc.scan()?.chapters).toHaveLength(2)
  })

  it('没有打开项目时返回 no-project', () => {
    const result = service().createChapter()
    expect(result).toEqual({ ok: false, reason: 'no-project' })
  })
})
