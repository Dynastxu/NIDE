import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { defineTemplate } from '@nide/ui-contracts'
import { WorkbenchLayout, type StripeButton, type ZoneId } from '@nide/workbench/client'

const Pane = defineTemplate({ name: 'TestPane' }, () => <span>pane</span>)

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const zones: Record<ZoneId, boolean> = {
  leftTop: true,
  leftBottom: false,
  rightTop: true,
  rightBottom: false,
  bottomLeft: true,
  bottomRight: false
}

/** 每区两个按钮（验证"一个区多个视图"）。 */
const buttons: readonly StripeButton[] = [
  {
    zone: 'leftTop',
    viewId: 'explorer',
    side: 'left',
    anchor: 'top',
    label: '浏览器',
    icon: null,
    active: true
  },
  {
    zone: 'leftTop',
    viewId: 'structure',
    side: 'left',
    anchor: 'top',
    label: '结构',
    icon: null,
    active: false
  },
  {
    zone: 'leftBottom',
    viewId: 'git',
    side: 'left',
    anchor: 'middle',
    label: 'Git',
    icon: null,
    active: false
  },
  {
    zone: 'leftBottom',
    viewId: 'changes',
    side: 'left',
    anchor: 'middle',
    label: '变更',
    icon: null,
    active: false
  },
  {
    zone: 'bottomLeft',
    viewId: 'terminal',
    side: 'left',
    anchor: 'bottom',
    label: '终端',
    icon: null,
    active: true
  },
  {
    zone: 'bottomLeft',
    viewId: 'output',
    side: 'left',
    anchor: 'bottom',
    label: '输出',
    icon: null,
    active: false
  },
  {
    zone: 'rightTop',
    viewId: 'notifications',
    side: 'right',
    anchor: 'top',
    label: '通知',
    icon: null,
    active: true
  },
  {
    zone: 'rightTop',
    viewId: 'vocab',
    side: 'right',
    anchor: 'top',
    label: '单词本',
    icon: null,
    active: false
  },
  {
    zone: 'rightBottom',
    viewId: 'clues',
    side: 'right',
    anchor: 'middle',
    label: '线索',
    icon: null,
    active: false
  },
  {
    zone: 'rightBottom',
    viewId: 'characters',
    side: 'right',
    anchor: 'middle',
    label: '角色',
    icon: null,
    active: false
  },
  {
    zone: 'bottomRight',
    viewId: 'assistant',
    side: 'right',
    anchor: 'bottom',
    label: '协作',
    icon: null,
    active: false
  },
  {
    zone: 'bottomRight',
    viewId: 'log',
    side: 'right',
    anchor: 'bottom',
    label: '日志',
    icon: null,
    active: false
  }
]

const slots = {
  editor: <Pane />,
  leftTop: <Pane />,
  leftBottom: <Pane />,
  rightTop: <Pane />,
  rightBottom: <Pane />,
  bottomLeft: <Pane />,
  bottomRight: <Pane />
}

const render = (value: typeof slots, list: readonly StripeButton[] = buttons): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <WorkbenchLayout
        zones={zones}
        stripeButtons={list}
        onOpen={() => {}}
        status={<span>就绪</span>}
        slots={value}
      />
    </I18nProvider>
  )

describe('WorkbenchLayout', () => {
  it('两条按钮条 + 左列 / 编辑器 / 右列 + 底栏 + 状态栏', () => {
    const html = render(slots)
    expect(html).toContain('data-side="left"')
    expect(html).toContain('data-side="right"')
    expect(html).toContain('data-slot="resizable-panel-group"')
    expect(html).toContain('data-slot="resizable-handle"')
    expect(html).toContain('aria-label="editor"')
    expect(html).toContain('aria-label="status"')
    expect(html).toContain('就绪')
  })

  it('三段按钮：上/中/下；底栏那组没有分割线', () => {
    const html = render(slots)
    expect(html).toContain('data-anchor="top"')
    expect(html).toContain('data-anchor="middle"')
    expect(html).toContain('data-anchor="bottom"')
    // 每条按钮条只有上/中之间一条分割线（共 2 条）；底栏那组不画
    expect(html.match(/data-slot="stripe-divider"/g)).toHaveLength(2)
  })

  it('某侧缺了中组按钮就不画分割线（只剩上组也一样）', () => {
    const onlyTopAndBottom = buttons.filter((button) => button.anchor !== 'middle')
    const html = render(slots, onlyTopAndBottom)
    expect(html).not.toContain('data-slot="stripe-divider"')
  })

  it('右侧缺中组时只去掉右侧的分割线（左侧仍有）', () => {
    const leftFullRightWithoutMiddle = buttons.filter(
      (button) => button.side === 'left' || button.anchor !== 'middle'
    )
    const html = render(slots, leftFullRightWithoutMiddle)
    expect(html.match(/data-slot="stripe-divider"/g)).toHaveLength(1)
  })

  it('展开的按钮有高亮（secondary），未开的用 ghost', () => {
    const html = render(slots)
    expect(html).toContain('cn-button-variant-secondary')
    expect(html).toContain('cn-button-variant-ghost')
  })

  it('每个视图一个按钮，且不在另一侧重复', () => {
    const html = render(slots)
    expect(html.match(/aria-label="结构"/g)).toHaveLength(1)
    expect(html.match(/aria-label="Git"/g)).toHaveLength(1)
    expect(html.match(/aria-label="单词本"/g)).toHaveLength(1)
  })

  it('只渲染展开的区域内容', () => {
    const html = render(slots)
    // 展开的是 leftTop、rightTop、bottomLeft 与 editor，共 4 块
    expect(html.match(/<span>pane<\/span>/g)).toHaveLength(4)
  })

  it('缺区域时报接口错误', () => {
    expect(() => render({ editor: <Pane /> } as unknown as typeof slots)).toThrow()
  })
})
