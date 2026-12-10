import { CONTENT, defineInterface } from './interface.ts'

/**
 * 内置布局模板的接口（ADR 0024 修订）。
 *
 * 接口 = 插槽签名表。第三方要替换 `SidebarLayout`，就得
 * `implements: [SIDEBAR_LAYOUT_INTERFACE]`——插槽集合由接口给出，少一个都编译不出来。
 */

/** 左右布局：左栏 + 右栏。 */
export const SIDEBAR_LAYOUT_INTERFACE = defineInterface('layout.sidebar', {
  nav: CONTENT,
  main: CONTENT
})

/** 标题栏：左 / 中 / 右三段。 */
export const TITLE_BAR_INTERFACE = defineInterface('titlebar', {
  left: CONTENT,
  center: CONTENT,
  right: CONTENT
})

/** 插槽里的"任意模板"（转出 `CONTENT`，调用方少引一个模块）。 */
export { CONTENT }
