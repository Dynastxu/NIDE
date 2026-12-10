import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { SettingsContent } from '@nide/settings/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const render = (projectPath: string | null): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <SettingsContent projectPath={projectPath} />
    </I18nProvider>
  )

describe('SettingsContent', () => {
  it('带项目路径时显示路径', () => {
    const html = render('D:\\book')
    expect(html).toContain('D:\\book')
    expect(html).not.toContain('未指定项目')
  })

  it('没有项目时明确说"未指定"，不是空行', () => {
    expect(render(null)).toContain('未指定项目')
  })

  it('标题与占位段都在', () => {
    const html = render(null)
    expect(html).toContain('设置')
    expect(html).toContain('当前项目')
    expect(html).toContain('M1')
  })
})
