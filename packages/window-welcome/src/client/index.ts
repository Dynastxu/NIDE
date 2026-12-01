import { WelcomeView } from './WelcomeView.tsx'

/**
 * 欢迎窗口的 client 半。
 *
 * **默认导出**是窗口界面组件：`gen:client-roster` 按 `nide.client.windowTypes`
 * 生成花名册时用的就是它。
 */
export { WelcomeView }
export { RecentProjects, WelcomeContent } from './WelcomeContent.tsx'
export type { RecentProjectsProps, WelcomeContentProps, WelcomeProject } from './WelcomeContent.tsx'
export default WelcomeView
