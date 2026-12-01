import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SidebarNav, type SidebarNavItem } from '@nide/ui'

const items: SidebarNavItem[] = [
  { id: 'projects', label: '项目' },
  { id: 'plugins', label: '插件' }
]

const noop = (): void => {}

describe('SidebarNav', () => {
  it('标题在上，选项在下', () => {
    const html = renderToStaticMarkup(
      <SidebarNav title="NIDE" items={items} activeId="projects" onSelect={noop} />
    )
    expect(html).toContain('nide-sidebar-nav__title')
    expect(html).toContain('NIDE')
    expect(html).toContain('项目')
    expect(html).toContain('插件')

    // 标题在选项之前
    expect(html.indexOf('nide-sidebar-nav__title')).toBeLessThan(
      html.indexOf('nide-sidebar-nav__items')
    )
  })

  it('选中项带 is-active 与 aria-current', () => {
    const html = renderToStaticMarkup(
      <SidebarNav title="NIDE" items={items} activeId="plugins" onSelect={noop} />
    )
    expect(html).toContain('is-active')
    expect(html).toContain('aria-current="page"')
  })
})
