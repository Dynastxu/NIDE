import { useState, type ReactElement } from 'react'
import { FolderTree, GitBranch, Info, Lightbulb, ListTree, Search } from 'lucide-react'
import { useT } from '@nide/i18n'
import {
  PanePlaceholder,
  SIZE_DEFAULTS,
  SIZE_LIMITS,
  StatusLabel,
  WorkbenchLayout,
  type SizeKey,
  type StripeButton,
  type ZoneId
} from './WorkbenchLayout.tsx'

/** 默认展开：左上（浏览器）、右上（大纲）、底部左（搜索）；其余收起。 */
const INITIAL_ZONES: Readonly<Record<ZoneId, boolean>> = {
  leftTop: true,
  leftBottom: false,
  rightTop: true,
  rightBottom: false,
  bottomLeft: true,
  bottomRight: false
}

const clamp = (value: number, key: SizeKey): number => {
  const [min, max] = SIZE_LIMITS[key]
  return Math.min(max, Math.max(min, value))
}

/**
 * 工作台窗口的界面。
 *
 * 布局状态（哪些区展开、各尺寸）属于窗口，放在这里；`WorkbenchLayout` 只接收结果并摆放。
 * 七视图的内容由其他能力包贡献，现在用占位顶上。
 */
export function WorkbenchView(): ReactElement {
  const t = useT()
  const [zones, setZones] = useState<Record<ZoneId, boolean>>({ ...INITIAL_ZONES })
  const [sizes, setSizes] = useState<Record<SizeKey, number>>({ ...SIZE_DEFAULTS })

  const toggle = (id: ZoneId): void => {
    setZones((current) => ({ ...current, [id]: !current[id] }))
  }

  const resize = (key: SizeKey, delta: number): void => {
    setSizes((current) => ({ ...current, [key]: clamp(current[key] + delta, key) }))
  }

  const resetSize = (key: SizeKey): void => {
    setSizes((current) => ({ ...current, [key]: SIZE_DEFAULTS[key] }))
  }

  const stripeButtons: readonly StripeButton[] = [
    {
      zone: 'leftTop',
      side: 'left',
      anchor: 'top',
      label: t('workbench.explorer'),
      icon: <FolderTree />,
      active: zones.leftTop
    },
    {
      zone: 'leftBottom',
      side: 'left',
      anchor: 'middle',
      label: t('workbench.git'),
      icon: <GitBranch />,
      active: zones.leftBottom
    },
    {
      zone: 'bottomLeft',
      side: 'left',
      anchor: 'bottom',
      label: t('workbench.search'),
      icon: <Search />,
      active: zones.bottomLeft
    },
    {
      zone: 'rightTop',
      side: 'right',
      anchor: 'top',
      label: t('workbench.outline'),
      icon: <ListTree />,
      active: zones.rightTop
    },
    {
      zone: 'rightBottom',
      side: 'right',
      anchor: 'middle',
      label: t('workbench.clues'),
      icon: <Lightbulb />,
      active: zones.rightBottom
    },
    {
      zone: 'bottomRight',
      side: 'right',
      anchor: 'bottom',
      label: t('workbench.status'),
      icon: <Info />,
      active: zones.bottomRight
    }
  ]

  return (
    <WorkbenchLayout
      zones={zones}
      sizes={sizes}
      stripeButtons={stripeButtons}
      onToggle={toggle}
      onResize={resize}
      onResetSize={resetSize}
      status={<StatusLabel text={t('workbench.ready')} />}
      slots={{
        editor: <PanePlaceholder title={t('workbench.editor')} />,
        leftTop: <PanePlaceholder title={t('workbench.explorer')} />,
        leftBottom: <PanePlaceholder title={t('workbench.git')} />,
        rightTop: <PanePlaceholder title={t('workbench.outline')} />,
        rightBottom: <PanePlaceholder title={t('workbench.clues')} />,
        bottomLeft: <PanePlaceholder title={t('workbench.search')} />,
        bottomRight: <PanePlaceholder title={t('workbench.status')} />
      }}
    />
  )
}
