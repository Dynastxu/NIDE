import type { ReactElement } from 'react'

/**
 * 一个窗口的界面组件。
 *
 * 参数只有启动信息里与界面有关的部分；窗口要读别的东西（项目、设置）应该走
 * `@nide/sdk` 调宿主，而不是让壳注入。
 */
export type WindowView = (props: { reason: string | null }) => ReactElement | null
