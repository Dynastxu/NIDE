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
    expect(html).toContain('NIDE')
    expect(html).toContain('项目')
    expect(html).toContain('插件')
    expect(html.indexOf('NIDE')).toBeLessThan(html.indexOf('项目'))
  })

  it('用 shadcn 的 sidebar 组件：cn-sidebar-menu-button', () => {
    const html = renderToStaticMarkup(
      <SidebarNav title="NIDE" items={items} activeId="projects" onSelect={noop} />
    )
    expect(html).toContain('data-slot="sidebar"')
    expect(html).toContain('cn-sidebar-menu-button')
    expect(html).toContain('data-slot="sidebar-menu-button"')
  })

  it('选中项带 data-active 与 aria-current', () => {
    const html = renderToStaticMarkup(
      <SidebarNav title="NIDE" items={items} activeId="plugins" onSelect={noop} />
    )
    expect(html).toContain('data-active="true"')
    expect(html).toContain('aria-current="page"')
  })
})
