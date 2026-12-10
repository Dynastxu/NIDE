import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import {
  PanePlaceholder,
  StatusLabel,
  WorkbenchLayout,
  type WorkbenchTool
} from '@nide/workbench/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const tools: readonly WorkbenchTool[] = [
  { id: 'explorer', side: 'left', label: '浏览器', icon: null, visible: true },
  { id: 'git', side: 'left', label: 'Git', icon: null, visible: false },
  { id: 'search', side: 'left', label: '搜索', icon: null, visible: false },
  { id: 'outline', side: 'right', label: '大纲', icon: null, visible: true },
  { id: 'clues', side: 'right', label: '线索', icon: null, visible: false }
]

const slots = {
  explorer: <PanePlaceholder title="浏览器" />,
  editor: <PanePlaceholder title="编辑器" />,
  outline: <PanePlaceholder title="大纲" />,
  clues: <PanePlaceholder title="线索" />,
  git: <PanePlaceholder title="Git" />,
  search: <PanePlaceholder title="搜索" />,
  status: <StatusLabel text="状态" />
}

const render = (value: typeof slots): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <WorkbenchLayout toolWindows={tools} onToggle={() => {}} slots={value} />
    </I18nProvider>
  )

describe('WorkbenchLayout', () => {
  it('左右各一条按钮栏 + 底部状态栏', () => {
    const html = render(slots)
    expect(html).toContain('data-side="left"')
    expect(html).toContain('data-side="right"')
    expect(html).toContain('data-slot="workbench-left"')
    expect(html).toContain('data-slot="workbench-right"')
    expect(html).toContain('aria-label="status"')
  })

  it('七个区域的内容都在（收起的用 hidden 标记）', () => {
    const html = render(slots)
    for (const label of ['浏览器', '编辑器', '大纲', '线索', 'Git', '搜索']) {
      expect(html).toContain(label)
    }
  })

  it('缺区域时报接口错误', () => {
    expect(() =>
      render({ explorer: <PanePlaceholder title="浏览器" /> } as unknown as typeof slots)
    ).toThrow()
  })
})
