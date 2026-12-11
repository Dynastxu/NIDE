import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Tree, type TreeNode } from '@nide/ui'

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
