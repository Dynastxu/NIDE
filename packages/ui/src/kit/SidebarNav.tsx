import { defineTemplate } from '../templates/index.ts'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '../components/ui/sidebar.tsx'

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
 * 结构用 shadcn 的 Sidebar 系列组件（base 风格，ADR 0023）：`Sidebar` / `SidebarHeader` /
 * `SidebarGroup` / `SidebarMenu` / `SidebarMenuButton`。选中项带 `data-active` 与
 * `aria-current="page"`，样式来自 `cn-sidebar-menu-button`。
 *
 * 和 `SidebarLayout` 配合用：把它放进 `nav` 插槽，右侧放当前选项的内容。
 */
export const SidebarNav = defineTemplate<SidebarNavProps>({ name: 'SidebarNav' }, (props) => (
  <Sidebar>
    <SidebarHeader>
      <h1 className="text-base font-semibold">{props.title}</h1>
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>导航</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {props.items.map((item) => (
              <SidebarMenuItem key={item.id}>
                <SidebarMenuButton
                  isActive={item.id === props.activeId}
                  onClick={() => {
                    props.onSelect(item.id)
                  }}
                >
                  {item.label}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
))
