import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SettingsAction } from '@nide/window-welcome/client'

describe('SettingsAction', () => {
  it('是带 aria-label 的标题栏按钮，图标来自 Lucide', () => {
    const html = renderToStaticMarkup(<SettingsAction />)
    expect(html).toContain('aria-label="设置"')
    expect(html).toContain('nide-titlebar__action')
    expect(html).toContain('class="lucide')
    expect(html).toContain('no-drag')
  })
})
