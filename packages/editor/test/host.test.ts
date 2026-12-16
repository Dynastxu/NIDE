import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ProjectService } from '@nide/project'
import editorPlugin, { type EditorReadResult, type EditorWriteResult } from '@nide/editor/host'

type Handler = (...args: unknown[]) => unknown
type Handlers = Record<string, Handler>

const dirs: string[] = []

/** 每个用例一个临时目录。 */
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-editor-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** 造一个 service + 一个已打开的项目根，并捕获 editor 命名空间的 RPC handlers。 */
function setup(): {
  svc: ProjectService
  root: string
  call: (method: string, ...args: unknown[]) => unknown
} {
  const root = path.join(tempDir(), 'book')
  const svc = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
  svc.create(root)

  let handlers: Handlers | undefined
  const ctx = {
    host: {
      rpc: {
        register: (_namespace: string, value: Handlers) => {
          handlers = value
        }
      }
    },
    project: svc
  }
  editorPlugin.apply(ctx as never)

  return {
    svc,
    root,
    call: (method, ...args) => {
      const handler = handlers?.[method]
      if (!handler) throw new Error(`missing handler ${method}`)
      return handler(...args)
    }
  }
}

describe('editor 宿主：读写文件', () => {
  it('读项目里的文本文件；写回后能读到新内容', () => {
    const { root, call } = setup()
    const file = path.join(root, 'chapter', '第一章.md')
    fs.writeFileSync(file, '旧内容', 'utf8')

    const read = call('read', file) as EditorReadResult
    expect(read).toEqual({ ok: true, text: '旧内容' })

    const write = call('write', file, '新内容') as EditorWriteResult
    expect(write).toEqual({ ok: true })
    expect(fs.readFileSync(file, 'utf8')).toBe('新内容')
    expect(call('read', file)).toEqual({ ok: true, text: '新内容' })
  })

  it('相对路径按当前项目根解析', () => {
    const { root, call } = setup()
    fs.writeFileSync(path.join(root, 'clue.yaml'), 'name: 伏笔', 'utf8')
    expect(call('read', 'clue.yaml')).toEqual({ ok: true, text: 'name: 伏笔' })
  })

  it('项目根外的绝对路径 / 相对越界路径都被拒绝', () => {
    const { call } = setup()
    const outside = path.join(tempDir(), 'outside.txt')
    fs.writeFileSync(outside, 'secret', 'utf8')

    expect(call('read', outside)).toMatchObject({ ok: false, reason: 'outside-project' })
    expect(call('read', '../outside.txt')).toMatchObject({ ok: false, reason: 'outside-project' })
    expect(call('write', outside, 'hacked')).toMatchObject({
      ok: false,
      reason: 'outside-project'
    })
    expect(fs.readFileSync(outside, 'utf8')).toBe('secret')
  })

  it('没有打开项目时返回 no-project', () => {
    const svc = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
    let handlers: Handlers | undefined
    editorPlugin.apply({
      host: {
        rpc: {
          register: (_namespace: string, value: Handlers) => {
            handlers = value
          }
        }
      },
      project: svc
    } as never)

    expect(handlers?.read?.('a.md')).toEqual({ ok: false, reason: 'no-project' })
  })

  it('write 的文本不是字符串时返回 invalid-input，不写盘', () => {
    const { root, call } = setup()
    const file = path.join(root, 'a.md')
    fs.writeFileSync(file, '原文', 'utf8')

    expect(call('write', file, 123)).toMatchObject({ ok: false, reason: 'invalid-input' })
    expect(fs.readFileSync(file, 'utf8')).toBe('原文')
  })
})
