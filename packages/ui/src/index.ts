/**
 * `@nide/ui` 的唯一入口。
 *
 * 子路径也可以直接引（`@nide/ui/templates`、`@nide/ui/slots`、`@nide/ui/kit/SidebarLayout`）——
 * `exports` 是 `./*`。这里再列一遍，是为了让"这个包到底有什么"在 IDE 里一眼可见。
 */
export * from './templates/index.ts'
export * from './slots/index.ts'
export * from './renderer/index.tsx'
export * from './window-views/index.ts'
export * from './kit/title-bar-actions.ts'
export { Button, type ButtonProps } from './kit/Button.tsx'
export { Input, type InputProps } from './kit/Input.tsx'
export { SidebarLayout, type SidebarLayoutProps } from './kit/SidebarLayout.tsx'
export { SidebarNav, type SidebarNavItem, type SidebarNavProps } from './kit/SidebarNav.tsx'
export {
  TitleBar,
  TitleBarLabel,
  WindowControls,
  type TitleBarLabelProps,
  type TitleBarProps,
  type WindowControlsProps
} from './kit/TitleBar.tsx'
