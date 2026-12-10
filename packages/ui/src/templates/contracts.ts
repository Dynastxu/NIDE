import { CONTENT, defineInterface } from './interface.ts'

/**
 * 内置布局模板的插槽契约（ADR 0024）。
 *
 * 每个可替换的模板都导出自己的接口：第三方要替换 `SidebarLayout`，就必须实现
 * {@link SIDEBAR_LAYOUT_INTERFACE}（提供 `nav` 与 `main` 两个插槽），否则插不进去。
 */

/** 左右布局：左栏 + 右栏。 */
export const SIDEBAR_LAYOUT_INTERFACE = defineInterface('layout.sidebar', ['nav', 'main'])

/** 标题栏：左 / 中 / 右三段。 */
export const TITLE_BAR_INTERFACE = defineInterface('titlebar', ['left', 'center', 'right'])

/**
 * 插槽里的"任意模板"。
 *
 * 直接转出 {@link CONTENT}，让调用方写契约时只引一个模块。
 */
export { CONTENT }
