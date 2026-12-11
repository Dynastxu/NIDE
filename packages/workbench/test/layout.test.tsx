import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import {
  PanePlaceholder,
  WorkbenchLayout,
  type StripeButton,
  type ZoneId
} from '@nide/workbench/client'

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
  editor: <PanePlaceholder title="编辑器" />,
  leftTop: <PanePlaceholder title="浏览器" />,
  leftBottom: <PanePlaceholder title="Git" />,
  rightTop: <PanePlaceholder title="大纲" />,
  rightBottom: <PanePlaceholder title="线索" />,
  bottomLeft: <PanePlaceholder title="搜索" />,
  bottomRight: <PanePlaceholder title="状态" />
}

const render = (value: typeof slots): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <WorkbenchLayout
        zones={zones}
        stripeButtons={buttons}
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
    expect(html).toContain('浏览器')
    expect(html).toContain('大纲')
    expect(html).toContain('搜索')
  })

  it('缺区域时报接口错误', () => {
    expect(() =>
      render({ editor: <PanePlaceholder title="编辑器" /> } as unknown as typeof slots)
    ).toThrow()
  })
})
