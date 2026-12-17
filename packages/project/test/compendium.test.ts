import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ProjectService } from '../src/service.ts'
import type { CompendiumField } from '../src/domain/compendium.ts'

const dirs: string[] = []

/** 每个用例一个临时目录。 */
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nide-compendium-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** 打开一个新建的空项目。 */
function setup(): { svc: ProjectService; root: string } {
  const root = path.join(tempDir(), 'book')
  const svc = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
  svc.create(root)
  return { svc, root }
}

/** 人物图鉴的完整字段表。 */
const PEOPLE_FIELDS: readonly CompendiumField[] = [
  { name: 'id', type: 'str' },
  { name: '名称', type: 'str', min: 1, max: 20 },
  { name: '年龄', type: 'int', min: 0, max: 150 },
  { name: '评分', type: 'float', min: 0, max: 10 },
  { name: '在世', type: 'bool' },
  { name: '出生', type: 'date', min: '1900-01-01', max: '2025-12-31' }
]

describe('图鉴本与字段表', () => {
  it('新建图鉴本：写 compendium.yaml，扫描读到字段与默认范围', () => {
    const { svc, root } = setup()
    const result = svc.createCompendium('人物', PEOPLE_FIELDS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.compendium.name).toBe('人物')
    expect(result.compendium.dir).toBe(path.join(root, 'compendium', '人物'))

    const yaml = fs.readFileSync(path.join(result.compendium.dir, 'compendium.yaml'), 'utf8')
    expect(yaml).toContain('name: 人物')
    expect(yaml).toContain('min: 0')

    const scan = svc.scan()
    expect(scan?.errors).toEqual([])
    expect(scan?.compendiums[0]).toMatchObject({
      name: '人物',
      fields: PEOPLE_FIELDS,
      entries: []
    })
  })

  it('没有 id 字段、id 不是 str、非法范围都拒绝，不建目录', () => {
    const { svc, root } = setup()
    const cases: Array<{ fields: CompendiumField[]; match: string }> = [
      {
        fields: [{ name: '名称', type: 'str' }],
        match: '必须包含 id'
      },
      {
        fields: [
          { name: 'id', type: 'int' },
          { name: '名称', type: 'str' }
        ],
        match: 'id 字段的类型必须是字符串（str）'
      },
      {
        fields: [
          { name: 'id', type: 'str' },
          { name: '年龄', type: 'int', min: 10, max: 1 }
        ],
        match: 'min 不能大于 max'
      },
      {
        fields: [
          { name: 'id', type: 'str' },
          { name: '年龄', type: 'int', min: 1.5 }
        ],
        match: 'min 必须是整数'
      },
      {
        fields: [
          { name: 'id', type: 'str' },
          { name: '出生', type: 'date', min: '2025-02-30' }
        ],
        match: 'YYYY-MM-DD'
      },
      {
        fields: [
          { name: 'id', type: 'str' },
          { name: '在世', type: 'bool', min: 0 }
        ],
        match: '不支持范围限制'
      },
      {
        fields: [
          { name: 'id', type: 'str' },
          { name: '名称', type: 'str' },
          { name: '名称', type: 'str' }
        ],
        match: '重复'
      }
    ]
    for (const [index, item] of cases.entries()) {
      const result = svc.createCompendium(`坏图鉴${index}`, item.fields)
      expect(result).toMatchObject({ ok: false, reason: 'invalid-fields' })
      if (result.ok || result.reason !== 'invalid-fields') continue
      expect(result.detail).toContain(item.match)
    }
    expect(fs.readdirSync(path.join(root, 'compendium'))).toEqual([])
  })

  it('同名图鉴本拒绝；updateCompendiumFields 只改字段表', () => {
    const { svc, root } = setup()
    const created = svc.createCompendium('人物', PEOPLE_FIELDS)
    expect(created.ok).toBe(true)
    if (!created.ok) return

    expect(svc.createCompendium('人物', PEOPLE_FIELDS)).toMatchObject({
      ok: false,
      reason: 'name-taken'
    })

    const nextFields: CompendiumField[] = [
      { name: 'id', type: 'str' },
      { name: '名字', type: 'str' }
    ]
    const updated = svc.updateCompendiumFields(created.compendium.dir, nextFields)
    expect(updated.ok).toBe(true)
    expect(svc.scan()?.compendiums[0]?.fields).toEqual(nextFields)
    expect(svc.scan()?.compendiums[0]?.name).toBe('人物')
    expect(fs.existsSync(path.join(root, 'compendium', '人物'))).toBe(true)
  })
})

describe('图鉴条目与 id 唯一性', () => {
  it('新建 / 更新 / 删除条目：值按字段类型保存，显示名用第一个非 id 字段', () => {
    const { svc, root } = setup()
    const book = svc.createCompendium('人物', PEOPLE_FIELDS)
    if (!book.ok) throw new Error('createCompendium failed')

    const created = svc.createCompendiumEntry(book.compendium.dir, {
      id: ' p-001 ',
      名称: '张三',
      年龄: 30,
      评分: 8.5,
      在世: true,
      出生: '2000-01-01'
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.entry).toMatchObject({
      id: 'p-001',
      label: '张三',
      values: { id: 'p-001', 名称: '张三', 年龄: 30, 评分: 8.5, 在世: true, 出生: '2000-01-01' }
    })
    expect(path.dirname(created.entry.file)).toBe(path.join(root, 'compendium', '人物'))

    const scan = svc.scan()
    expect(scan?.errors).toEqual([])
    expect(scan?.compendiums[0]?.entries).toHaveLength(1)
    expect(scan?.compendiums[0]?.entries[0]?.label).toBe('张三')

    const updated = svc.updateCompendiumEntry(created.entry.file, {
      id: 'p-002',
      名称: '张三丰',
      年龄: 151
    })
    expect(updated).toMatchObject({ ok: false, reason: 'invalid-entry' })
    if (!updated.ok) expect(updated.detail).toContain('不能大于 150')

    const good = svc.updateCompendiumEntry(created.entry.file, {
      id: 'p-002',
      名称: '张三丰',
      年龄: 120
    })
    expect(good.ok).toBe(true)
    if (good.ok) expect(good.entry).toMatchObject({ id: 'p-002', label: '张三丰' })

    // 只留 id 时显示名退回 id
    const onlyId = svc.updateCompendiumEntry(created.entry.file, { id: 'p-003' })
    expect(onlyId.ok).toBe(true)
    if (onlyId.ok) expect(onlyId.entry).toMatchObject({ id: 'p-003', label: 'p-003' })

    const deleted = svc.deleteCompendiumEntry(created.entry.file)
    expect(deleted).toMatchObject({ ok: true, deleted: { id: 'p-003' } })
    expect(fs.existsSync(created.entry.file)).toBe(false)
    expect(svc.scan()?.compendiums[0]?.entries).toEqual([])
  })

  it('id 在全部图鉴本之间唯一：跨图鉴本重复 / 更新成别人的 id 都被拒绝', () => {
    const { svc } = setup()
    const people = svc.createCompendium('人物', PEOPLE_FIELDS)
    const items = svc.createCompendium('物品', [
      { name: 'id', type: 'str' },
      { name: '名称', type: 'str' }
    ])
    if (!people.ok || !items.ok) throw new Error('createCompendium failed')

    const first = svc.createCompendiumEntry(people.compendium.dir, { id: 'shared-1', 名称: '甲' })
    expect(first.ok).toBe(true)
    const second = svc.createCompendiumEntry(items.compendium.dir, {
      id: 'shared-1',
      名称: '乙'
    })
    expect(second).toMatchObject({ ok: false, reason: 'id-taken' })
    if (!second.ok && second.reason === 'id-taken') {
      expect(second.detail).toContain('shared-1')
    }

    const other = svc.createCompendiumEntry(items.compendium.dir, { id: 'item-1', 名称: '剑' })
    expect(other.ok).toBe(true)
    if (!other.ok || !first.ok) return

    // 更新自己保留原 id 合法；更新成别人的 id 拒绝
    expect(svc.updateCompendiumEntry(other.entry.file, { id: 'item-1', 名称: '长剑' }).ok).toBe(
      true
    )
    expect(svc.updateCompendiumEntry(first.entry.file, { id: 'item-1', 名称: '甲' })).toMatchObject(
      { ok: false, reason: 'id-taken' }
    )
    // 同一个 id 在同一个图鉴本里当然也重复
    expect(
      svc.createCompendiumEntry(people.compendium.dir, { id: 'item-1', 名称: '丙' })
    ).toMatchObject({ ok: false, reason: 'id-taken' })
  })

  it('类型与范围校验：空 id、字符串长度、整数、浮点、布尔、日期、未知字段', () => {
    const { svc } = setup()
    const book = svc.createCompendium('人物', PEOPLE_FIELDS)
    if (!book.ok) throw new Error('createCompendium failed')
    const dir = book.compendium.dir

    const badCases: Array<{ values: Record<string, unknown>; match: string }> = [
      { values: { 名称: '无 id' }, match: 'id 必须填写' },
      { values: { id: '   ' }, match: 'id 必须填写' },
      { values: { id: 'a', 名称: '' }, match: '' }, // 空的可选字段被省略，合法
      {
        values: { id: 'a', 名称: '这是一个超过二十个字符的很长很长的名字啊啊' },
        match: '不能大于 20'
      },
      { values: { id: 'a', 年龄: 1.5 }, match: '必须是整数' },
      { values: { id: 'a', 年龄: '30' }, match: '必须是整数' },
      { values: { id: 'a', 年龄: 151 }, match: '不能大于 150' },
      { values: { id: 'a', 年龄: -1 }, match: '不能小于 0' },
      { values: { id: 'a', 评分: 10.5 }, match: '不能大于 10' },
      { values: { id: 'a', 在世: 'true' }, match: '必须是布尔值' },
      { values: { id: 'a', 出生: '2025-02-30' }, match: 'YYYY-MM-DD' },
      { values: { id: 'a', 出生: '2026-01-01' }, match: '不能晚于 2025-12-31' },
      { values: { id: 'a', 不存在: 'x' }, match: '未知字段' }
    ]
    for (const [index, item] of badCases.entries()) {
      const result = svc.createCompendiumEntry(dir, item.values)
      if (item.match === '') {
        expect(result.ok).toBe(true)
        if (result.ok) fs.rmSync(result.entry.file)
        continue
      }
      expect(result, `case ${index}`).toMatchObject({ ok: false, reason: 'invalid-entry' })
      if (!result.ok && result.reason === 'invalid-entry') {
        expect(result.detail, `case ${index}`).toContain(item.match)
      }
    }
  })

  it('扫描手工改坏的文件：缺 id 字段、坏范围、重复 id、类型不符都进 errors', () => {
    const { svc, root } = setup()
    const base = path.join(root, 'compendium')
    fs.mkdirSync(path.join(base, '人物'), { recursive: true })
    fs.writeFileSync(
      path.join(base, '人物', 'compendium.yaml'),
      [
        'name: 人物',
        'field:',
        '  - name: id',
        '    type: str',
        '  - name: 年龄',
        '    type: int',
        '    min: 0',
        '    max: 10'
      ].join('\n'),
      'utf8'
    )
    fs.writeFileSync(path.join(base, '人物', 'a.yaml'), 'id: p-1\n年龄: 3\n', 'utf8')
    fs.writeFileSync(path.join(base, '人物', 'b.yaml'), 'id: p-1\n年龄: 3\n', 'utf8')
    fs.writeFileSync(path.join(base, '人物', 'c.yaml'), 'id: p-2\n年龄: 99\n', 'utf8')

    fs.mkdirSync(path.join(base, '坏字段'), { recursive: true })
    fs.writeFileSync(
      path.join(base, '坏字段', 'compendium.yaml'),
      'name: 坏字段\nfield:\n  - name: 名称\n    type: str\n',
      'utf8'
    )
    fs.mkdirSync(path.join(base, '坏范围'), { recursive: true })
    fs.writeFileSync(
      path.join(base, '坏范围', 'compendium.yaml'),
      'name: 坏范围\nfield:\n  - name: id\n    type: str\n  - name: 分数\n    type: float\n    min: 2\n    max: 1\n',
      'utf8'
    )

    const scan = svc.scan()
    const messages = scan?.errors.map((error) => error.message) ?? []
    expect(messages.some((m) => m.includes('id p-1 重复'))).toBe(true)
    expect(messages.some((m) => m.includes('不能大于 10'))).toBe(true)
    expect(messages.some((m) => m.includes('必须包含 id 字段'))).toBe(true)
    expect(messages.some((m) => m.includes('min 不能大于 max'))).toBe(true)
    expect(scan?.compendiums.find((item) => item.name === '人物')?.entries).toHaveLength(1)
  })

  it('没有项目 / 找不到图鉴本时返回对应原因', () => {
    const fresh = new ProjectService({ file: path.join(tempDir(), 'projects.json') })
    expect(fresh.createCompendium('人物', PEOPLE_FIELDS)).toEqual({
      ok: false,
      reason: 'no-project'
    })
    expect(fresh.createCompendiumEntry('x', { id: 'a' })).toEqual({
      ok: false,
      reason: 'no-project'
    })
    expect(fresh.deleteCompendiumEntry('x')).toEqual({ ok: false, reason: 'no-project' })

    const { svc } = setup()
    expect(svc.updateCompendiumFields('no-such-dir', PEOPLE_FIELDS)).toEqual({
      ok: false,
      reason: 'not-found'
    })
    expect(svc.createCompendiumEntry('no-such-dir', { id: 'a' })).toEqual({
      ok: false,
      reason: 'not-found'
    })
    expect(svc.updateCompendiumEntry('no-such-file', { id: 'a' })).toEqual({
      ok: false,
      reason: 'not-found'
    })
    expect(svc.deleteCompendiumEntry('no-such-file')).toEqual({ ok: false, reason: 'not-found' })
  })
})
