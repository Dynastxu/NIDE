import { CONTENT, SIDEBAR_LAYOUT_INTERFACE } from '../templates/contracts.ts'
import { defineTemplate } from '../templates/index.ts'
import './SidebarLayout.css'

/**
 * 左右布局的属性。
 *
 * 插槽由 `defineTemplate` 声明的 `slots: ['nav', 'main']` 决定，所以这里不需要再写
 * `slots` 字段——组件接收到的 props 是 `SidebarLayoutProps & { slots: Slots<'nav' | 'main'> }`。
 */
export interface SidebarLayoutProps {
  /** 布局不接收额外属性；保留这个空接口是为了让调用方有类型可标注 */
  readonly layout?: never
}

/**
 * 左右布局模板：左侧导航 + 右侧内容。
 *
 * 组合模板（ADR 0006）：两个插槽都必填，内容只能是模板元素。布局本身不产生额外留白，
 * 两侧各自滚动——导航长、内容长时互不影响。
 *
 * 用法：
 * ```tsx
 * <SidebarLayout slots={{ nav: <RecentProjects … />, main: <WelcomeIntro … /> }} />
 * ```
 */
export const SidebarLayout = defineTemplate<SidebarLayoutProps, 'nav' | 'main'>(
  {
    name: 'SidebarLayout',
    implements: [SIDEBAR_LAYOUT_INTERFACE],
    slots: { nav: CONTENT, main: CONTENT }
  },
  (props) => (
    <div className="nide-sidebar-layout">
      <nav className="nide-sidebar-layout__nav" aria-label="导航">
        {props.slots?.nav}
      </nav>
      <main className="nide-sidebar-layout__main">{props.slots?.main}</main>
    </div>
  )
)
