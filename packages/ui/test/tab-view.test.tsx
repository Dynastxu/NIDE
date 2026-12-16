import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { defineTemplate } from '@nide/ui-contracts'
import { TabView, type TabItem } from '@nide/ui'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const ContentA = defineTemplate({ name: 'TestContentA' }, () => <span>content-a</span>)
const ContentB = defineTemplate({ name: 'TestContentB' }, () => <span>content-b</span>)
const RightA = defineTemplate({ name: 'TestRightA' }, () => <span>right-a</span>)
const RightB = defineTemplate({ name: 'TestRightB' }, () => <span>right-b</span>)
const Empty = defineTemplate({ name: 'TestEmpty' }, () => <span>nothing-open</span>)

const tabs: readonly TabItem[] = [
  {
    id: 'a',
    title: '第一章.md',
    icon: <span data-icon="a" />,
    content: <ContentA />,
    right: <RightA />
  },
  {
    id: 'b',
    title: '第二章.md',
    icon: <span data-icon="b" />,
    closeIcon: <span>custom-close</span>,
    content: <ContentB />,
    right: <RightB />
  }
]

const render = (props: Partial<Parameters<typeof TabView>[0]> = {}): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <TabView tabs={tabs} activeId="a" onClose={() => {}} {...props} />
    </I18nProvider>
  )

describe('TabView', () => {
  it('渲染每个标签的图标、标题；只显示选中标签的右侧自定义视图', () => {
    const html = render()
    expect(html).toContain('data-icon="a"')
    expect(html).toContain('data-icon="b"')
    expect(html).toContain('第一章.md')
    expect(html).toContain('第二章.md')
    expect(html).toContain('right-a')
    expect(html).not.toContain('right-b')
  })

  it('切换选中标签后右侧视图跟着换', () => {
    const html = render({ activeId: 'b' })
    expect(html).toContain('right-b')
    expect(html).not.toContain('right-a')
  })

  it('内容区保留所有标签，非当前的 hidden（切换不丢编辑器状态）', () => {
    const html = render()
    expect(html).toContain('content-a')
    expect(html).toContain('content-b')
    expect(html).toMatch(/data-tab-id="a"[^>]*class="h-full min-h-0 min-w-0"/)
    expect(html).toMatch(/data-tab-id="b" hidden=""/)
  })

  it('关闭按钮有默认 ×；可换成自定义 closeIcon；不传 onClose 则不显示', () => {
    const html = render()
    expect(html.match(/data-slot="tab-close"/g)).toHaveLength(2)
    expect(html).toContain('custom-close')
    expect(html.match(/<svg[^>]*lucide-x/g) ?? []).toHaveLength(1)
    expect(html).not.toContain('无此文本')
    const noClose = render({ onClose: undefined })
    expect(noClose).not.toContain('data-slot="tab-close"')
  })

  it('没有标签时渲染 empty 模板', () => {
    const html = render({ tabs: [], empty: <Empty /> })
    expect(html).toContain('nothing-open')
    expect(html).not.toContain('role="tab"')
  })

  it('空白标签的右侧视图区域不渲染', () => {
    const html = render({ tabs: [{ id: 'c', title: 'c', content: <ContentA /> }] })
    expect(html).not.toContain('data-slot="tab-right"')
  })
})
