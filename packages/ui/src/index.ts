/**
 * `@nide/ui` 的入口：**默认实现**（shadcn 组件 + 布局/控件模板 + 样式）。
 *
 * 接口与机制在 `@nide/ui-contracts`（ADR 0025）：模板定义、插槽校验、窗口视图注册表、
 * 标题栏动作注册表都在那边。第三方 UI 包替换默认实现时只依赖 contracts，不依赖本包。
 */
export { Button, type ButtonProps } from './kit/Button.tsx'
export { Input, type InputProps } from './kit/Input.tsx'
export { DatePicker, type DatePickerProps } from './kit/DatePicker.tsx'
export {
  Tree,
  TreeMenu,
  type TreeNode,
  type TreeProps,
  type TreeMenuProps,
  type TreeMenuPoint
} from './kit/Tree.tsx'
export {
  ToolWindow,
  ToolWindowTitle,
  type ToolWindowProps,
  type ToolWindowTitleProps
} from './kit/ToolWindow.tsx'
export { TabView, type TabItem, type TabViewProps } from './kit/TabView.tsx'
export { SidebarLayout, type SidebarLayoutProps } from './kit/SidebarLayout.tsx'
export { SidebarNav, type SidebarNavItem, type SidebarNavProps } from './kit/SidebarNav.tsx'
export {
  TitleBar,
  TitleBarLabel,
  TitleBarLeading,
  TitleBarMenuButton,
  TitleBarSettingsButton,
  WindowControls,
  type TitleBarLabelProps,
  type TitleBarLeadingProps,
  type TitleBarMenuButtonProps,
  type TitleBarProps,
  type TitleBarSettingsButtonProps,
  type WindowControlsProps
} from './kit/TitleBar.tsx'
export { AppMenubar, type AppMenubarProps } from './kit/AppMenubar.tsx'
