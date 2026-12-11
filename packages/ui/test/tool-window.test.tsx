import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { defineTemplate } from '@nide/ui-contracts'
import { ToolWindow, ToolWindowTitle } from '@nide/ui'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const Actions = defineTemplate({ name: 'TestActions' }, () => <span>actions-slot</span>)
const Content = defineTemplate({ name: 'TestContent' }, () => <span>content-slot</span>)

const render = (): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <ToolWindow
        onClose={() => {}}
        onMore={() => {}}
        slots={{
          title: <ToolWindowTitle text="项目" />,
          actions: <Actions />,
          content: <Content />
        }}
      />
    </I18nProvider>
  )

describe('ToolWindow', () => {
  it('标题栏三段 + 内容插槽都渲染', () => {
    const html = render()
    expect(html).toContain('项目')
    expect(html).toContain('actions-slot')
    expect(html).toContain('content-slot')
    expect(html).toContain('data-slot="tool-window"')
  })

  it('模板管理的按钮区带 aria-label', () => {
    const html = render()
    expect(html).toContain('aria-label="更多"')
    expect(html).toContain('aria-label="关闭工具窗"')
  })

  it('缺内容插槽时报接口错误', () => {
    expect(() =>
      renderToStaticMarkup(
        <I18nProvider i18n={i18n}>
          <ToolWindow
            slots={
              {
                title: <ToolWindowTitle text="项目" />
              } as unknown as Parameters<typeof ToolWindow>[0]['slots']
            }
          />
        </I18nProvider>
      )
    ).toThrow()
  })
})
