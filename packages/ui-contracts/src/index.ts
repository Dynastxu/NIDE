/**
 * `@nide/ui-contracts` 的入口：UI 的**接口与机制**，不含任何默认实现。
 *
 * 这里放什么：
 * - 模板 / 插槽接口（`defineTemplate`、`defineInterface`、`CONTENT`）；
 * - 插槽渲染（`Slot` / `SlotProvider`）；
 * - 内置布局接口（`SIDEBAR_LAYOUT_INTERFACE`、`TITLE_BAR_INTERFACE`）；
 * - 注册表（窗口视图、标题栏动作）。
 *
 * 不放什么：具体的 shadcn 组件、`TitleBar` / `SidebarLayout` 等默认实现、主题与样式——
 * 那些在 `@nide/ui`（默认实现包）。第三方 UI 包只依赖本包就能提供自己的实现（ADR 0025）。
 */
export * from './templates/index.ts'
export * from './slots/index.ts'
export * from './renderer/index.tsx'
export * from './window-views/index.ts'
export * from './registries/title-bar-actions.ts'
export * from './registries/title-bar-views.ts'
export * from './menus/index.ts'
export * from './shortcuts/index.ts'
