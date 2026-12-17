import * as React from 'react'
import { Menubar as MenubarPrimitive } from '@base-ui/react/menubar'
import { cn } from '../../lib/utils.ts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  type DropdownMenuContentProps
} from './dropdown-menu.tsx'

/**
 * shadcn/ui 的 Menubar —— base-nova 风格（源码参考
 * ui.shadcn.com/r/styles/base-nova/menubar.json）。
 *
 * 横向菜单栏 + 每个菜单一个 Base UI Menu；不是模板，要进插槽请包 `defineTemplate`。
 * `MenubarContent` 的 `className` 直接交给底层下拉弹出层，因此 `cn` 会合并覆盖外观。
 */

/**
 * 横向菜单栏容器。
 *
 * @param props - Base UI Menubar 属性
 * @returns 菜单栏
 */
function Menubar({ className, ...props }: MenubarPrimitive.Props) {
  return (
    <MenubarPrimitive
      data-slot="menubar"
      className={cn('flex h-8 items-center gap-0.5 rounded-lg border p-[3px]', className)}
      {...props}
    />
  )
}

/**
 * 菜单栏里的一个菜单根。
 *
 * @param props - 下拉菜单根属性
 * @returns 菜单根
 */
function MenubarMenu({ ...props }: React.ComponentProps<typeof DropdownMenu>) {
  return <DropdownMenu data-slot="menubar-menu" {...props} />
}

/**
 * 菜单栏分组。
 *
 * @param props - 下拉菜单分组属性
 * @returns 分组
 */
function MenubarGroup({ ...props }: React.ComponentProps<typeof DropdownMenuGroup>) {
  return <DropdownMenuGroup data-slot="menubar-group" {...props} />
}

/**
 * 顶栏菜单触发器（一个菜单标题）。
 *
 * @param props - 下拉菜单触发器属性
 * @returns 触发器按钮
 */
function MenubarTrigger({ className, ...props }: React.ComponentProps<typeof DropdownMenuTrigger>) {
  return (
    <DropdownMenuTrigger
      data-slot="menubar-trigger"
      className={cn(
        'hover:bg-muted aria-expanded:bg-muted flex items-center rounded-sm px-1.5 py-[2px] text-sm font-medium outline-hidden select-none',
        className
      )}
      {...props}
    />
  )
}

/**
 * 顶栏菜单的下拉内容。
 *
 * @param props - 下拉内容属性
 * @returns 下拉弹出层
 */
function MenubarContent({
  className,
  align = 'start',
  alignOffset = -4,
  sideOffset = 6,
  ...props
}: DropdownMenuContentProps) {
  return (
    <DropdownMenuContent
      data-slot="menubar-content"
      align={align}
      alignOffset={alignOffset}
      sideOffset={sideOffset}
      className={cn('min-w-40 rounded-lg', className)}
      {...props}
    />
  )
}

/**
 * 顶栏菜单条目。
 *
 * @param props - 下拉菜单条目属性
 * @returns 菜单条目
 */
function MenubarItem({ className, ...props }: React.ComponentProps<typeof DropdownMenuItem>) {
  return <DropdownMenuItem data-slot="menubar-item" className={className} {...props} />
}

/**
 * 顶栏菜单子菜单根。
 *
 * @param props - 下拉菜单子菜单属性
 * @returns 子菜单根
 */
function MenubarSub({ ...props }: React.ComponentProps<typeof DropdownMenuSub>) {
  return <DropdownMenuSub data-slot="menubar-sub" {...props} />
}

/**
 * 打开子菜单的顶层条目。
 *
 * @param props - 下拉菜单子菜单触发器属性
 * @returns 子菜单触发器
 */
function MenubarSubTrigger({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuSubTrigger>) {
  return <DropdownMenuSubTrigger data-slot="menubar-sub-trigger" className={className} {...props} />
}

/**
 * 子菜单弹出层。
 *
 * @param props - 下拉菜单子菜单内容属性
 * @returns 子菜单内容
 */
function MenubarSubContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuSubContent>) {
  return <DropdownMenuSubContent data-slot="menubar-sub-content" className={className} {...props} />
}

/**
 * 顶栏菜单分割线。
 *
 * @param props - 下拉菜单分割线属性
 * @returns 分割线
 */
function MenubarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
  return <DropdownMenuSeparator data-slot="menubar-separator" className={className} {...props} />
}

/**
 * 顶栏菜单条目的快捷键提示。
 *
 * @param props - 下拉菜单快捷键属性
 * @returns 快捷键文本
 */
function MenubarShortcut({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuShortcut>) {
  return <DropdownMenuShortcut data-slot="menubar-shortcut" className={className} {...props} />
}

export {
  Menubar,
  MenubarMenu,
  MenubarGroup,
  MenubarTrigger,
  MenubarContent,
  MenubarItem,
  MenubarSub,
  MenubarSubTrigger,
  MenubarSubContent,
  MenubarSeparator,
  MenubarShortcut
}
