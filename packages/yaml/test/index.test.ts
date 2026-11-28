import { describe, expect, it } from 'vitest'
import { parseYaml, stringifyYaml } from '@nide/yaml'

describe('parseYaml', () => {
  it('解析映射与嵌套数组（线索的形状）', () => {
    const result = parseYaml(
      [
        'name: 张三癌症',
        'desc: 张三其实得了癌症在化疗',
        'related:',
        '  - id: C-3',
        '    desc: 假装只是头皮发炎',
        '  - id: C-12',
        '    desc: 病历掉在地上'
      ].join('\n')
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value).toEqual({
      name: '张三癌症',
      desc: '张三其实得了癌症在化疗',
      related: [
        { id: 'C-3', desc: '假装只是头皮发炎' },
        { id: 'C-12', desc: '病历掉在地上' }
      ]
    })
  })

  it('空文本是 null，不是错误', () => {
    expect(parseYaml('')).toEqual({ ok: true, value: null })
  })

  it('语法错误带行列与文件名，不抛', () => {
    const result = parseYaml('name: [unclosed\n', 'compendium.yaml')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.file).toBe('compendium.yaml')
    expect(result.error.line).toBeGreaterThan(0)
    expect(result.error.message.toLowerCase()).toContain('flow')
  })

  it('重复键算错误（不静默覆盖）', () => {
    const result = parseYaml('a: 1\na: 2\n')
    expect(result.ok).toBe(false)
  })
})

describe('stringifyYaml', () => {
  it('长描述不折行', () => {
    const long = '很'.repeat(200)
    const text = stringifyYaml({ desc: long })
    expect(text).toContain(long)
    expect(text.trimEnd().split('\n')).toHaveLength(1)
  })

  it('往返一致', () => {
    const value = {
      name: '卷一',
      id: 'J-1',
      sort: 1,
      field: [{ name: '年龄', type: "int | '未知'" }]
    }
    const result = parseYaml(stringifyYaml(value))
    expect(result).toEqual({ ok: true, value })
  })
})

