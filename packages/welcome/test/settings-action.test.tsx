import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { SettingsAction } from '@nide/welcome/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

describe('SettingsAction', () => {
  it('是带 aria-label 的标题栏按钮，外观用 base 风格 cn-button', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <SettingsAction />
      </I18nProvider>
    )
    expect(html).toContain('aria-label="设置"')
    expect(html).toContain('cn-button')
    expect(html).toContain('cn-button-size-icon-sm')
    expect(html).toContain('class="lucide')
    expect(html).toContain('no-drag')
  })
})
