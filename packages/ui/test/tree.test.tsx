import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { Tree, TreeMenu, type TreeNode } from '@nide/ui'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const items: readonly TreeNode[] = [
  {
    id: 'a',
    label: 'chapter-1',
    children: [
      { id: 'a-1', label: 'leaf-1' },
      { id: 'a-2', label: 'leaf-2' }
    ]
  },
  { id: 'b', label: 'leaf-b' }
]

const withI18n = (node: React.ReactNode): string =>
  renderToStaticMarkup(<I18nProvider i18n={i18n}>{node}</I18nProvider>)

describe('Tree', () => {
  it('展开的节点渲染子节点，收起的不渲染', () => {
    const open = renderToStaticMarkup(
      <Tree
        items={items}
        expanded={['a']}
        selected={null}
        onToggle={() => {}}
        onSelect={() => {}}
      />
    )
    expect(open).toContain('leaf-1')
    expect(open).toContain('leaf-2')

    const closed = renderToStaticMarkup(<Tree items={items} expanded={[]} />)
    expect(closed).not.toContain('leaf-1')
    expect(closed).toContain('chapter-1')
  })

  it('有子节点时渲染展开按钮，叶子不渲染', () => {
    const html = renderToStaticMarkup(<Tree items={items} expanded={[]} />)
    expect(html.match(/aria-expanded/g)?.length).toBe(1)
  })

  it('选中项带高亮类', () => {
    const html = renderToStaticMarkup(<Tree items={items} expanded={[]} selected="b" />)
    expect(html).toContain('bg-accent')
  })
})

describe('TreeMenu', () => {
  it('渲染菜单项、分组分割线、图标与快捷键', () => {
    const html = withI18n(
      <TreeMenu
        items={[
          {
            id: 'new-chapter',
            label: '新建章节',
            group: 'create',
            priority: 20,
            shortcut: 'Mod+N',
            action: () => {}
          },
          {
            id: 'rename',
            label: '重命名',
            group: 'edit',
            priority: 10,
            action: () => {}
          },
          {
            id: 'move',
            label: '移动',
            group: 'edit',
            priority: 5,
            submenu: [{ id: 'move-top', label: '移到最前', action: () => {} }]
          }
        ]}
        at={{ x: 10, y: 20 }}
        onClose={() => {}}
      />
    )
    expect(html).toContain('role="menu"')
    expect(html).toContain('role="menuitem"')
    expect(html).toContain('新建章节')
    expect(html).toContain('Ctrl+N')
    expect(html).toContain('aria-haspopup="menu"')
    // 不同组之间一条分割线；同组的 rename/move 之间没有
    expect(html.match(/data-slot="tree-menu-separator"/g)?.length).toBe(1)
    expect(html).toContain('left:10px')
    expect(html.indexOf('新建章节')).toBeLessThan(html.indexOf('重命名'))
    expect(html.indexOf('重命名')).toBeLessThan(html.indexOf('移动'))
  })

  it('菜单未打开时树里不渲染 menuitem', () => {
    const html = withI18n(
      <Tree
        items={items}
        expanded={[]}
        menuItems={() => [{ id: 'new-chapter', label: '新建章节', action: () => {} }]}
      />
    )
    expect(html).not.toContain('role="menuitem"')
    expect(html).toContain('data-slot="tree"')
  })
})
