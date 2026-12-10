import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { ErrorView } from '@nide/window-error/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const render = (props: { missing?: string; reason?: string } = {}): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <ErrorView {...props} />
    </I18nProvider>
  )

describe('ErrorView', () => {
  it('显示缺失的窗口 id', () => {
    const html = render({ missing: 'window-workbench' })
    expect(html).toContain('窗口打不开')
    expect(html).toContain('window-workbench')
  })

  it('显示失败原因', () => {
    const html = render({ reason: 'project.yaml 第 3 行：未知键 nope' })
    expect(html).toContain('project.yaml 第 3 行')
  })

  it('没有缺失项时给通用说明', () => {
    expect(render()).toContain('启动过程中出错了')
  })
})
