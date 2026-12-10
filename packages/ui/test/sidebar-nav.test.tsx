import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { SidebarNav, type SidebarNavItem } from '@nide/ui'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const items: SidebarNavItem[] = [
  { id: 'projects', label: '项目' },
  { id: 'plugins', label: '插件' }
]

const noop = (): void => {}

const render = (activeId: string): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <SidebarNav title="NIDE" items={items} activeId={activeId} onSelect={noop} />
    </I18nProvider>
  )

describe('SidebarNav', () => {
  it('标题在上，选项在下', () => {
    const html = render('projects')
    expect(html).toContain('NIDE')
    expect(html).toContain('项目')
    expect(html).toContain('插件')
    expect(html.indexOf('NIDE')).toBeLessThan(html.indexOf('项目'))
  })

  it('用 shadcn 的 sidebar 组件：cn-sidebar-menu-button', () => {
    const html = render('projects')
    expect(html).toContain('data-slot="sidebar"')
    expect(html).toContain('cn-sidebar-menu-button')
    expect(html).toContain('data-slot="sidebar-menu-button"')
  })

  it('选中项带 data-active 与 aria-current', () => {
    const html = render('plugins')
    expect(html).toContain('data-active="true"')
    expect(html).toContain('aria-current="page"')
  })
})
