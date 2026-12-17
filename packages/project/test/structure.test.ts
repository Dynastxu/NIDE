import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_PROJECT_CONFIG,
  scanProject,
  typeExpressionProblem,
  type ChapterNode,
  type ProjectScan
} from '@nide/project'

const dirs: string[] = []

function tempProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-structure-'))
  dirs.push(root)
  return root
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** 写一个文件（父目录自动建）。 */
function write(root: string, relative: string, content = ''): void {
  const file = path.join(root, relative)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content, 'utf8')
}

function scan(root: string): ProjectScan {
  return scanProject(root, DEFAULT_PROJECT_CONFIG)
}

/** 只取章节树里的卷。 */
function volumes(nodes: readonly ChapterNode[]): ChapterNode[] {
  return nodes.filter((node) => node.kind !== 'chapter')
}

describe('scanProject · chapter', () => {
  it('卷、章、分组都扫得出来', () => {
    const root = tempProject()
    write(root, 'chapter/卷一/chapter.yaml', 'name: 卷一\nid: J-1\nsort: 1\n')
    write(root, 'chapter/卷一/第一章.md', '# 第一章\n')
    write(root, 'chapter/卷一/第一章.yaml', 'name: 第一章\nid: C-1\nsort: 1\n')
    write(root, 'chapter/散章/第三章.md', '# 第三章\n')
    write(root, 'chapter/散章/第三章.yaml', 'name: 第三章\nid: C-3\n')

    const result = scan(root)
    expect(result.errors).toEqual([])

    const [volume] = volumes(result.chapters)
    expect(volume).toMatchObject({ kind: 'volume', id: 'J-1', name: '卷一', sort: 1 })
    if (volume?.kind === 'volume') {
      expect(volume.children[0]).toMatchObject({ kind: 'chapter', id: 'C-1', name: '第一章' })
    }

    const group = result.chapters.find((node) => node.kind === 'group')
    expect(group?.kind).toBe('group')
    if (group?.kind === 'group') {
      expect(group.children[0]).toMatchObject({ kind: 'chapter', id: 'C-3' })
    }
  })

  it('.md 缺同名 .yaml → 报错并跳过', () => {
    const root = tempProject()
    write(root, 'chapter/第一章.md', '# 第一章\n')

    const result = scan(root)
    expect(result.chapters).toEqual([])
    expect(result.errors[0]?.message).toContain('缺少同名 .yaml')
  })

  it('id 重复 → 报错', () => {
    const root = tempProject()
    write(root, 'chapter/a.md', '# a\n')
    write(root, 'chapter/a.yaml', 'name: a\nid: C-1\n')
    write(root, 'chapter/b.md', '# b\n')
    write(root, 'chapter/b.yaml', 'name: b\nid: C-1\n')

    const result = scan(root)
    expect(result.errors.some((error) => error.message.includes('id C-1 重复'))).toBe(true)
  })

  it('未知键 → 报错', () => {
    const root = tempProject()
    write(root, 'chapter/a.md', '# a\n')
    write(root, 'chapter/a.yaml', 'name: a\nid: C-1\nnope: 1\n')

    expect(scan(root).errors.some((error) => error.message.includes('未知键 nope'))).toBe(true)
  })
})

describe('scanProject · compendium', () => {
  it('读字段与类型表达式', () => {
    const root = tempProject()
    write(
      root,
      'compendium/character/compendium.yaml',
      [
        'name: 角色图鉴',
        'field:',
        '  - name: id',
        '    type: str',
        '  - name: 名称',
        '    type: str',
        '  - name: 年龄',
        "    type: int | '未知'"
      ].join('\n')
    )

    const result = scan(root)
    expect(result.errors).toEqual([])
    expect(result.compendiums[0]).toMatchObject({
      name: '角色图鉴',
      fields: [
        { name: 'id', type: 'str' },
        { name: '名称', type: 'str' },
        { name: '年龄', type: "int | '未知'" }
      ],
      entries: []
    })
  })

  it('不认识的类型 → 报错', () => {
    const root = tempProject()
    write(root, 'compendium/bad/compendium.yaml', 'name: 坏\nfield:\n  - name: x\n    type: nope\n')

    expect(scan(root).errors.some((error) => error.message.includes('不认识的类型'))).toBe(true)
  })
})

describe('scanProject · clue', () => {
  it('读线索并校验引用', () => {
    const root = tempProject()
    write(root, 'chapter/a.md', '# a\n')
    write(root, 'chapter/a.yaml', 'name: a\nid: C-1\n')
    write(
      root,
      'clue/伏笔/张癌.yaml',
      [
        'name: 张三癌症',
        'desc: 其实得了癌症',
        'related:',
        '  - id: C-1',
        '    desc: 假装头皮发炎'
      ].join('\n')
    )

    const result = scan(root)
    expect(result.errors).toEqual([])
    expect(result.clues[0]).toMatchObject({
      name: '张三癌症',
      desc: '其实得了癌症',
      related: [{ id: 'C-1', desc: '假装头皮发炎' }]
    })
  })

  it('引用不存在的章节 id → 报错', () => {
    const root = tempProject()
    write(root, 'clue/x.yaml', 'name: x\nrelated:\n  - id: C-99\n')

    const result = scan(root)
    expect(result.errors[0]?.message).toContain('不存在的章节 id C-99')
  })
})

describe('scanProject · 空项目', () => {
  it('目录都不存在时给空结果，不报错', () => {
    const result = scan(tempProject())
    expect(result).toEqual({ chapters: [], compendiums: [], clues: [], errors: [] })
  })
})

describe('typeExpressionProblem', () => {
  it('标量名与字面量联合合法', () => {
    expect(typeExpressionProblem('str')).toBeNull()
    expect(typeExpressionProblem("int | '未知'")).toBeNull()
    expect(typeExpressionProblem("'是' | '否'")).toBeNull()
  })

  it('空表达式与未知类型不合法', () => {
    expect(typeExpressionProblem('   ')).not.toBeNull()
    expect(typeExpressionProblem('nope')).toContain('不认识的类型')
    expect(typeExpressionProblem('str[]')).not.toBeNull()
  })
})
