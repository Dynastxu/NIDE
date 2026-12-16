import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { MonacoEditor } from '@nide/editor/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

describe('MonacoEditor', () => {
  it('挂载前是 loading 状态，不触碰 DOM / Monaco', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <MonacoEditor language="markdown" />
      </I18nProvider>
    )
    expect(html).toContain('data-slot="monaco-editor"')
    expect(html).toContain('data-state="loading"')
    expect(html).toContain('role="status"')
    expect(html).toContain('正在加载编辑器…')
  })
})
