import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { PanePlaceholder, WorkbenchLayout } from '@nide/workbench/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const render = (slots: Parameters<typeof WorkbenchLayout>[0]['slots']): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <WorkbenchLayout slots={slots} />
    </I18nProvider>
  )

describe('WorkbenchLayout', () => {
  it('渲染七个区域与状态栏', () => {
    const html = render({
      explorer: <PanePlaceholder title="浏览器" />,
      editor: <PanePlaceholder title="编辑器" />,
      outline: <PanePlaceholder title="大纲" />,
      clues: <PanePlaceholder title="线索" />,
      git: <PanePlaceholder title="Git" />,
      search: <PanePlaceholder title="搜索" />,
      status: <PanePlaceholder title="状态" />
    })
    for (const label of ['浏览器', '编辑器', '大纲', '线索', 'Git', '搜索', '状态']) {
      expect(html).toContain(label)
    }
    expect(html).toContain('aria-label="status"')
  })

  it('缺区域时报接口错误', () => {
    expect(() =>
      render({
        explorer: <PanePlaceholder title="浏览器" />
      } as unknown as Parameters<typeof WorkbenchLayout>[0]['slots'])
    ).toThrow()
  })
})
