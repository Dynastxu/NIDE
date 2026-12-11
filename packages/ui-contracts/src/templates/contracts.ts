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

/**
 * 工作台七视图（ADR 0027）。
 *
 * 只定义"有哪七个区域"，不定义摆放——摆放是当前 UI 包的自由。其他能力包往这些区域
 * 贡献内容（后续的贡献点注册表），区域本身永远存在。
 */
export const WORKBENCH_INTERFACE = defineInterface('window.workbench', {
  editor: CONTENT,
  leftTop: CONTENT,
  leftBottom: CONTENT,
  rightTop: CONTENT,
  rightBottom: CONTENT,
  bottomLeft: CONTENT,
  bottomRight: CONTENT
})

/**
 * 工具窗模板（区域视图的外壳）。
 *
 * 每个区域视图（中间主视图除外）都套这层：标题栏 + 内容。
 * 标题栏分为三段：自定义左侧（标题）/ 模板管理的按钮区 / 自定义右侧。
 */
export const TOOL_WINDOW_INTERFACE = defineInterface('tool-window', {
  title: CONTENT,
  actions: CONTENT,
  content: CONTENT
})

/** 插槽里的"任意模板"（转出 `CONTENT`，调用方少引一个模块）。 */
export { CONTENT }
