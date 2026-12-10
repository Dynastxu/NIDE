import { WorkbenchView } from './WorkbenchView.tsx'

/**
 * 工作台窗口的 client 半。
 *
 * **默认导出**是窗口界面组件：`gen:client-roster` 按 `nide.client.windowTypes`
 * 生成花名册时用的就是它。
 */
export { WorkbenchView }
export { PanePlaceholder, StatusLabel, WorkbenchLayout } from './WorkbenchLayout.tsx'
export type {
  PanePlaceholderProps,
  StatusLabelProps,
  WorkbenchLayoutProps,
  WorkbenchTool,
  WorkbenchToolId
} from './WorkbenchLayout.tsx'
export default WorkbenchView
