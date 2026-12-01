import { defineTemplate } from '../templates/index.ts'
import './SidebarNav.css'

/** 导航项。 */
export interface SidebarNavItem {
  /** 稳定 id，用来表示选中项 */
  id: string
  /** 显示文字 */
  label: string
}

/** 左栏导航的属性。 */
export interface SidebarNavProps {
  /** 顶部标题（应用名或区块名） */
  title: string
  /** 导航项 */
  items: readonly SidebarNavItem[]
  /** 当前选中的 id */
  activeId: string
  /** 选中某一项时调用 */
  onSelect: (id: string) => void
}

/**
 * 左栏导航模板：顶部标题 + 标题下面的选项列表。
 *
 * 和 `SidebarLayout` 配合用：把本组件放进 `nav` 插槽，右侧放当前选项的内容。
 * 选中项用 `aria-current="page"` 表达，样式来自 `.is-active`。
 */
export const SidebarNav = defineTemplate<SidebarNavProps>({ name: 'SidebarNav' }, (props) => (
  <div className="nide-sidebar-nav">
    <h1 className="nide-sidebar-nav__title">{props.title}</h1>
    <ul className="nide-sidebar-nav__items">
      {props.items.map((item) => {
        const active = item.id === props.activeId
        return (
          <li key={item.id}>
            <button
              type="button"
              className={active ? 'is-active' : undefined}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                props.onSelect(item.id)
              }}
            >
              {item.label}
            </button>
          </li>
        )
      })}
    </ul>
  </div>
))
