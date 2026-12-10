import type { ReactNode } from 'react'
import { defineTemplate } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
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
  /** 可选图标（Lucide 组件） */
  icon?: ReactNode
}

/** 左栏导航的属性。 */
export interface SidebarNavProps {
  /** 顶部标题（应用名或区块名） */
  title: string
  /** 标题下的一行说明（比如"本地工作区"） */
  subtitle?: string
  /** 导航项 */
  items: readonly SidebarNavItem[]
  /** 当前选中的 id */
  activeId: string
  /** 选中某一项时调用 */
  onSelect: (id: string) => void
  /** 底部信息（比如登录态 / 版本）；不传就不渲染底部 */
  footer?: string
}

/**
 * 左栏导航模板：工作区标识 + 分组菜单 + 底部信息。
 *
 * 结构照 shadcn base Sidebar（官网 docs/components/base/sidebar）：
 * `SidebarHeader`（标识）→ `SidebarGroup` + `SidebarGroupLabel` + `SidebarMenu`（带图标的
 * 菜单项）→ `SidebarFooter`（登录态）。选中项带 `data-active` 与 `aria-current`，
 * 样式来自 `cn-sidebar-menu-button`。
 */
export const SidebarNav = defineTemplate<SidebarNavProps>({ name: 'SidebarNav' }, (props) => {
  const t = useT()

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-1 py-1.5">
          <div className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold">
            {props.title.slice(0, 1).toUpperCase()}
          </div>
          <div className="grid min-w-0 flex-1 leading-tight">
            <span className="truncate text-sm font-medium">{props.title}</span>
            {props.subtitle ? (
              <span className="text-muted-foreground truncate text-xs">{props.subtitle}</span>
            ) : null}
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('ui.sidebar.nav')}</SidebarGroupLabel>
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
                    {item.icon ? (
                      <span className="flex items-center [&>svg]:size-4">{item.icon}</span>
                    ) : null}
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {props.footer ? (
        <SidebarFooter>
          <p className="text-muted-foreground px-2 py-1 text-xs">{props.footer}</p>
        </SidebarFooter>
      ) : null}
    </Sidebar>
  )
})
