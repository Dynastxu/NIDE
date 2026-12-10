import type { ReactElement } from 'react'
import { useT } from '@nide/i18n'
import { PanePlaceholder, WorkbenchLayout } from './WorkbenchLayout.tsx'

/**
 * 工作台窗口的界面。
 *
 * 现在七个区域都放占位；具体内容由其他能力包贡献（ADR 0027，贡献点注册表落地后接上）。
 * 区域标题走 `workbench.*` 词条。
 */
export function WorkbenchView(): ReactElement {
  const t = useT()

  return (
    <WorkbenchLayout
      slots={{
        explorer: <PanePlaceholder title={t('workbench.explorer')} />,
        editor: <PanePlaceholder title={t('workbench.editor')} />,
        outline: <PanePlaceholder title={t('workbench.outline')} />,
        clues: <PanePlaceholder title={t('workbench.clues')} />,
        git: <PanePlaceholder title={t('workbench.git')} />,
        search: <PanePlaceholder title={t('workbench.search')} />,
        status: <PanePlaceholder title={t('workbench.status')} />
      }}
    />
  )
}
