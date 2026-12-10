import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TemplateContractError, defineTemplate } from '@nide/ui-contracts'
import { SidebarLayout } from '@nide/ui'

const Nav = defineTemplate({ name: 'TestNav' }, () => <span>nav-content</span>)
const Main = defineTemplate({ name: 'TestMain' }, () => <span>main-content</span>)

/** 测试用的插槽类型（故意允许非法值，验证运行期校验）。 */
type LooseSlots = Parameters<typeof SidebarLayout>[0]['slots']

describe('SidebarLayout', () => {
  it('渲染左右两个插槽', () => {
    const html = renderToStaticMarkup(<SidebarLayout slots={{ nav: <Nav />, main: <Main /> }} />)
    expect(html).toContain('nide-sidebar-layout__nav')
    expect(html).toContain('nide-sidebar-layout__main')
    expect(html).toContain('nav-content')
    expect(html).toContain('main-content')
  })

  it('缺插槽时报契约错误', () => {
    expect(() =>
      renderToStaticMarkup(<SidebarLayout slots={{ nav: <Nav /> } as unknown as LooseSlots} />)
    ).toThrow(TemplateContractError)
  })

  it('插槽里放原生元素时报错', () => {
    expect(() =>
      renderToStaticMarkup(
        <SidebarLayout
          slots={
            {
              nav: <div>裸元素</div>,
              main: <Main />
            } as unknown as LooseSlots
          }
        />
      )
    ).toThrow(TemplateContractError)
  })
})
