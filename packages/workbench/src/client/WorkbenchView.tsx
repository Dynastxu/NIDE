import { useState, type ReactElement } from 'react'
import { FolderTree, GitBranch, Lightbulb, ListTree, Search } from 'lucide-react'
import { useT } from '@nide/i18n'
import {
  PanePlaceholder,
  StatusLabel,
  WorkbenchLayout,
  type WorkbenchTool,
  type WorkbenchToolId
} from './WorkbenchLayout.tsx'

/** 默认展开的工具窗：左侧文件树 + 右侧大纲；git / 线索 / 搜索先收起。 */
const INITIAL_VISIBLE: Readonly<Record<WorkbenchToolId, boolean>> = {
  explorer: true,
  git: false,
  outline: true,
  clues: false,
  search: false
}

/**
 * 工作台窗口的界面。
 *
 * 七视图的内容由其他能力包贡献（占位先顶上）；布局状态（哪些工具窗展开）属于窗口，
 * 因此放在这里，`WorkbenchLayout` 只接收结果并摆放。
 */
export function WorkbenchView(): ReactElement {
  const t = useT()
  const [visible, setVisible] = useState(INITIAL_VISIBLE)

  const toggle = (id: WorkbenchToolId): void => {
    setVisible((current) => ({ ...current, [id]: !current[id] }))
  }

  const tools: readonly WorkbenchTool[] = [
    {
      id: 'explorer',
      side: 'left',
      label: t('workbench.explorer'),
      icon: <FolderTree />,
      visible: visible.explorer
    },
    {
      id: 'git',
      side: 'left',
      label: t('workbench.git'),
      icon: <GitBranch />,
      visible: visible.git
    },
    {
      id: 'search',
      side: 'left',
      label: t('workbench.search'),
      icon: <Search />,
      visible: visible.search
    },
    {
      id: 'outline',
      side: 'right',
      label: t('workbench.outline'),
      icon: <ListTree />,
      visible: visible.outline
    },
    {
      id: 'clues',
      side: 'right',
      label: t('workbench.clues'),
      icon: <Lightbulb />,
      visible: visible.clues
    }
  ]

  return (
    <WorkbenchLayout
      toolWindows={tools}
      onToggle={toggle}
      slots={{
        explorer: <PanePlaceholder title={t('workbench.explorer')} />,
        editor: <PanePlaceholder title={t('workbench.editor')} />,
        outline: <PanePlaceholder title={t('workbench.outline')} />,
        clues: <PanePlaceholder title={t('workbench.clues')} />,
        git: <PanePlaceholder title={t('workbench.git')} />,
        search: <PanePlaceholder title={t('workbench.search')} />,
        status: <StatusLabel text={t('workbench.status')} />
      }}
    />
  )
}
