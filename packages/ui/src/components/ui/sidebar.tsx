import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Sidebar —— base 风格的精简版（ADR 0023）。
 *
 * 完整版（729 行）带 Provider、折叠、移动端 Sheet、Tooltip；我们窗口里的侧边栏是固定宽度的
 * 导航，用不到那些，所以只保留展示部分，类名与官方一致（`cn-sidebar-*`）。
 */

/**
 * 侧边栏容器（固定宽度、竖向布局）。
 *
 * @param props - 原生 aside 属性
 * @returns 侧边栏
 */
function Sidebar({ className, ...props }: ComponentProps<'aside'>) {
  return (
    <aside
      data-slot="sidebar"
      className={cn(
        'bg-sidebar text-sidebar-foreground border-sidebar-border flex h-full w-full shrink-0 flex-col rounded-xl border',
        className
      )}
      {...props}
    />
  )
}

/**
 * 侧边栏头部。
 *
 * @param props - 原生 div 属性
 * @returns 头部
 */
function SidebarHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="sidebar-header" className={cn('cn-sidebar-header', className)} {...props} />
  )
}

/**
 * 侧边栏内容区（占满剩余高度、可滚动、隐藏滚动条）。
 *
 * @param props - 原生 div 属性
 * @returns 内容区
 */
function SidebarContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn('cn-sidebar-content min-h-0 flex-1 overflow-auto', className)}
      {...props}
    />
  )
}

/**
 * 侧边栏分组。
 *
 * @param props - 原生 div 属性
 * @returns 分组
 */
function SidebarGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="sidebar-group" className={cn('cn-sidebar-group', className)} {...props} />
}

/**
 * 分组标题。
 *
 * @param props - 原生 div 属性
 * @returns 分组标题
 */
function SidebarGroupLabel({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-label"
      className={cn('cn-sidebar-group-label', className)}
      {...props}
    />
  )
}

/**
 * 分组内容。
 *
 * @param props - 原生 div 属性
 * @returns 分组内容
 */
function SidebarGroupContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-content"
      className={cn('cn-sidebar-group-content', className)}
      {...props}
    />
  )
}

/**
 * 侧边栏底部。
 *
 * @param props - 原生 div 属性
 * @returns 底部
 */
function SidebarFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="sidebar-footer" className={cn('cn-sidebar-footer', className)} {...props} />
  )
}

/**
 * 菜单列表。
 *
 * @param props - 原生 ul 属性
 * @returns 菜单
 */
function SidebarMenu({ className, ...props }: ComponentProps<'ul'>) {
  return <ul data-slot="sidebar-menu" className={cn('cn-sidebar-menu', className)} {...props} />
}

/**
 * 菜单项。
 *
 * @param props - 原生 li 属性
 * @returns 菜单项
 */
function SidebarMenuItem({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn('group/menu-item relative', className)}
      {...props}
    />
  )
}

/** 菜单按钮的属性。 */
export interface SidebarMenuButtonProps extends ComponentProps<'button'> {
  /** 当前项是否处于选中态（加 `data-active`，样式来自 `cn-sidebar-menu-button`） */
  isActive?: boolean
}

/**
 * 菜单按钮。
 *
 * @param props - 原生 button 属性 + `isActive`
 * @returns 菜单按钮
 */
function SidebarMenuButton({ className, isActive, ...props }: SidebarMenuButtonProps) {
  return (
    <button
      type="button"
      data-slot="sidebar-menu-button"
      data-active={isActive ? 'true' : undefined}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'cn-sidebar-menu-button cn-sidebar-menu-button-variant-default cn-sidebar-menu-button-size-default flex w-full items-center',
        className
      )}
      {...props}
    />
  )
}

export {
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
}
