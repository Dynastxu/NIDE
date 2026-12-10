import type { ReactElement } from 'react'
import { PanePlaceholder, WorkbenchLayout } from './WorkbenchLayout.tsx'

/**
 * 工作台窗口的界面。
 *
 * 现在七个区域都放占位；具体内容由其他能力包贡献（ADR 0027，贡献点注册表落地后接上）。
 */
export function WorkbenchView(): ReactElement {
  return (
    <WorkbenchLayout
      slots={{
        explorer: <PanePlaceholder title="浏览器" />,
        editor: <PanePlaceholder title="编辑器" />,
        outline: <PanePlaceholder title="大纲" />,
        clues: <PanePlaceholder title="线索" />,
        git: <PanePlaceholder title="Git" />,
        search: <PanePlaceholder title="搜索" />,
        status: <PanePlaceholder title="状态" />
      }}
    />
  )
}
