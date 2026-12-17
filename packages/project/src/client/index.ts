import { ProjectExplorer } from './ProjectExplorer.tsx'

/**
 * `@nide/project` 的 client 半。
 *
 * 提供工作台的文件树视图 `ProjectExplorer` 与图鉴条目编辑主视图 `CompendiumEntryView`；
 * 不作为窗口（`windowTypes` 为空，花名册会跳过它），由 `@nide/workbench` 直接组合。
 */
export {
  ProjectExplorer,
  type ExplorerFile,
  type ProjectExplorerProps
} from './ProjectExplorer.tsx'
export { CompendiumEntryView, type CompendiumEntryViewProps } from './CompendiumEntryView.tsx'
export default ProjectExplorer
