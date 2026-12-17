import { titleBarViews } from '@nide/ui-contracts'
import { ProjectExplorer } from './ProjectExplorer.tsx'
import { ProjectTitleBarView } from './ProjectTitleBarView.tsx'
import { registerProjectMenus } from './project-menus.tsx'

/**
 * `@nide/project` 的 client 半。
 *
 * 提供工作台的文件树视图 `ProjectExplorer` 与图鉴条目编辑主视图 `CompendiumEntryView`；
 * 不作为窗口（`windowTypes` 为空，花名册会跳过它），由 `@nide/workbench` 直接组合。
 * 同时向标题栏贡献项目下拉视图、向菜单注册表贡献“项目”菜单（ADR 0034）。
 */
export {
  ProjectExplorer,
  type ExplorerFile,
  type ProjectExplorerProps
} from './ProjectExplorer.tsx'
export { CompendiumEntryView, type CompendiumEntryViewProps } from './CompendiumEntryView.tsx'
export { ProjectTitleBarView } from './ProjectTitleBarView.tsx'

// 项目包的两个标题栏贡献：左侧项目下拉视图 + 顶栏“项目”菜单。
// 每个窗口的渲染进程各自加载 client 模块，因此注册天然按窗口隔离。
const disposeTitleBarView = titleBarViews.register({
  id: 'project-switcher',
  region: 'left',
  priority: 100,
  component: ProjectTitleBarView
})
const disposeProjectMenus = registerProjectMenus()
if (import.meta.hot) {
  // 模块热替换时先撤销旧贡献，否则同一 id 再注册会报“已注册”，菜单条目也会重复。
  import.meta.hot.dispose(() => {
    disposeTitleBarView()
    disposeProjectMenus()
  })
}

export default ProjectExplorer
