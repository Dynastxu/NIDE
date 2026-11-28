import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ProjectService, PROJECT_FILE } from '@nide/project'

const dirs: string[] = []
function tempDir(prefix = 'nide-project-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** 建一个带 .nide/project.yaml 的项目。 */
function makeProject(config = 'chapter: chapter/\n'): string {
  const root = tempDir()
  fs.mkdirSync(path.join(root, '.nide'), { recursive: true })
  fs.writeFileSync(path.join(root, PROJECT_FILE), config, 'utf8')
  return root
}

function service(events: string[] = []): ProjectService {
  return new ProjectService({
    file: path.join(tempDir('nide-userdata-'), 'projects.json'),
    now: () => 1000,
    emit: (event) => events.push(event)
  })
}

describe('ProjectService.open', () => {
  it('打开成功：返回配置、记进最近列表、发事件', () => {
    const root = makeProject()
    const events: string[] = []
    const svc = service(events)

    const result = svc.open(root)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.config.chapter).toBe('chapter/')
    expect(svc.current()?.path).toBe(root)
    expect(svc.list()).toHaveLength(1)
    expect(events).toEqual(['project/opened'])
  })

  it('路径不存在', () => {
    const svc = service()
    const result = svc.open(path.join(tempDir(), 'nope'))
    expect(result).toEqual({ ok: false, reason: 'missing' })
  })

  it('不是目录', () => {
    const file = path.join(tempDir(), 'file.txt')
    fs.writeFileSync(file, 'x', 'utf8')
    expect(service().open(file)).toEqual({ ok: false, reason: 'not-a-directory' })
  })

  it('缺 .nide/project.yaml', () => {
    const root = tempDir()
    const result = service().open(root)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('missing-config')
  })

  it('YAML 坏掉', () => {
    const root = makeProject('chapter: [unclosed\n')
    const result = service().open(root)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('invalid-config')
  })

  it('配置不合法（绝对路径）', () => {
    const root = makeProject('chapter: D:\\book\n')
    const result = service().open(root)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('invalid-config')
  })

  it('失败时不改当前项目、不写列表', () => {
    const svc = service()
    svc.open(makeProject())
    const bad = svc.open(tempDir())
    expect(bad.ok).toBe(false)
    expect(svc.current()).not.toBeNull()
    expect(svc.list()).toHaveLength(1)
  })
})

describe('ProjectService.close', () => {
  it('清当前、保留列表、发事件', () => {
    const events: string[] = []
    const svc = service(events)
    svc.open(makeProject())
    svc.close()

    expect(svc.current()).toBeNull()
    expect(svc.list()).toHaveLength(1)
    expect(events).toEqual(['project/opened', 'project/closed'])
  })

  it('没有打开时不发事件', () => {
    const events: string[] = []
    service(events).close()
    expect(events).toEqual([])
  })
})
