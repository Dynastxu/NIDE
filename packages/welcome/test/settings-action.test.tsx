import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SettingsAction } from '@nide/welcome/client'

describe('SettingsAction', () => {
  it('是带 aria-label 的标题栏按钮，外观用 base 风格 cn-button', () => {
    const html = renderToStaticMarkup(<SettingsAction />)
    expect(html).toContain('aria-label="设置"')
    expect(html).toContain('cn-button')
    expect(html).toContain('cn-button-size-icon-xs')
    expect(html).toContain('class="lucide')
    expect(html).toContain('no-drag')
  })
})
