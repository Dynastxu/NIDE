import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import {
  PanePlaceholder,
  SIZE_DEFAULTS,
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

const buttons: readonly StripeButton[] = [
  { zone: 'leftTop', side: 'left', anchor: 'top', label: '浏览器', icon: null, active: true },
  { zone: 'leftBottom', side: 'left', anchor: 'middle', label: 'Git', icon: null, active: false },
  { zone: 'bottomLeft', side: 'left', anchor: 'bottom', label: '搜索', icon: null, active: true },
  { zone: 'rightTop', side: 'right', anchor: 'top', label: '大纲', icon: null, active: true },
  {
    zone: 'rightBottom',
    side: 'right',
    anchor: 'middle',
    label: '线索',
    icon: null,
    active: false
  },
  { zone: 'bottomRight', side: 'right', anchor: 'bottom', label: '状态', icon: null, active: false }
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
        sizes={SIZE_DEFAULTS}
        stripeButtons={buttons}
        onToggle={() => {}}
        onResize={() => {}}
        onResetSize={() => {}}
        status={<span>就绪</span>}
        slots={value}
      />
    </I18nProvider>
  )

describe('WorkbenchLayout', () => {
  it('两条通高按钮条 + 左列 / 编辑器 / 右列 + 底栏', () => {
    const html = render(slots)
    expect(html).toContain('data-side="left"')
    expect(html).toContain('data-side="right"')
    expect(html).toContain('data-slot="workbench-left"')
    expect(html).toContain('data-slot="workbench-right"')
    expect(html).toContain('data-slot="workbench-bottom"')
    expect(html).toContain('aria-label="editor"')
    expect(html).toContain('aria-label="status"')
    expect(html).toContain('就绪')
  })

  it('按钮条区分上端与下端两组', () => {
    const html = render(slots)
    expect(html).toContain('data-anchor="top"')
    expect(html).toContain('data-anchor="middle"')
    expect(html).toContain('data-anchor="bottom"')
    expect(html).toContain('aria-label="Git"')
    expect(html).toContain('aria-label="状态"')
    // 一个视图只对应一个按钮：按钮不会在另一侧重复出现
    expect(html.match(/aria-label="Git"/g)).toHaveLength(1)
    expect(html.match(/aria-label="大纲"/g)).toHaveLength(1)
  })

  it('只渲染展开的区域内容', () => {
    const html = render(slots)
    expect(html).toContain('浏览器')
    expect(html).toContain('大纲')
    expect(html).toContain('搜索')
    expect(html).not.toContain('线索 ·')
  })

  it('缺区域时报接口错误', () => {
    expect(() =>
      render({ editor: <PanePlaceholder title="编辑器" /> } as unknown as typeof slots)
    ).toThrow()
  })
})
