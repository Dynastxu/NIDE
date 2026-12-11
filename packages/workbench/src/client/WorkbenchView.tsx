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

/** 六个区，每区两个视图（先用来验证"一个区多个按钮"。 */
const VIEWS: Record<ZoneId, readonly { id: string; labelKey: string; icon: React.ReactNode }[]> = {
  leftTop: [
    { id: 'explorer', labelKey: 'workbench.explorer', icon: <FolderTree /> },
    { id: 'structure', labelKey: 'workbench.structure', icon: <ListTree /> }
  ],
  leftBottom: [
    { id: 'git', labelKey: 'workbench.git', icon: <GitBranch /> },
    { id: 'changes', labelKey: 'workbench.changes', icon: <Info /> }
  ],
  bottomLeft: [
    { id: 'terminal', labelKey: 'workbench.terminal', icon: <Search /> },
    { id: 'output', labelKey: 'workbench.output', icon: <Info /> }
  ],
  rightTop: [
    { id: 'notifications', labelKey: 'workbench.notifications', icon: <ListTree /> },
    { id: 'vocab', labelKey: 'workbench.vocab', icon: <Info /> }
  ],
  rightBottom: [
    { id: 'clues', labelKey: 'workbench.clues', icon: <Lightbulb /> },
    { id: 'characters', labelKey: 'workbench.characters', icon: <Info /> }
  ],
  bottomRight: [
    { id: 'assistant', labelKey: 'workbench.assistant', icon: <ListTree /> },
    { id: 'log', labelKey: 'workbench.log', icon: <Info /> }
  ]
}

/** 每个区的默认视图（第一个）。 */
const DEFAULT_ACTIVE: Readonly<Record<ZoneId, string>> = {
  leftTop: 'explorer',
  leftBottom: 'git',
  rightTop: 'notifications',
  rightBottom: 'clues',
  bottomLeft: 'terminal',
  bottomRight: 'assistant'
}

/** 默认展开：左上、右上、底部左。 */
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
 * 布局状态（哪些区展开、每个区当前是哪个视图、各尺寸）属于窗口，放在这里；
 * `WorkbenchLayout` 只接收结果并摆放。七视图的内容由其他能力包贡献，现在用占位顶上。
 */
export function WorkbenchView(): ReactElement {
  const t = useT()
  const [zones, setZones] = useState<Record<ZoneId, boolean>>({ ...INITIAL_ZONES })
  const [active, setActive] = useState<Record<ZoneId, string>>({ ...DEFAULT_ACTIVE })
  const [sizes, setSizes] = useState<Record<SizeKey, number>>({ ...SIZE_DEFAULTS })

  /** 点按钮：同一按钮再点收起；否则打开该区并切到这个视图。 */
  const open = (zone: ZoneId, viewId: string): void => {
    setZones((current) => {
      const shown = current[zone] && active[zone] === viewId
      return { ...current, [zone]: !shown }
    })
    setActive((current) => ({ ...current, [zone]: viewId }))
  }

  const resize = (key: SizeKey, delta: number): void => {
    setSizes((current) => ({ ...current, [key]: clamp(current[key] + delta, key) }))
  }

  const resetSize = (key: SizeKey): void => {
    setSizes((current) => ({ ...current, [key]: SIZE_DEFAULTS[key] }))
  }

  const stripeButtons: readonly StripeButton[] = (
    Object.entries(VIEWS) as [ZoneId, (typeof VIEWS)[ZoneId]][]
  ).flatMap(([zone, views]) =>
    views.map((view) => ({
      zone,
      viewId: view.id,
      side:
        zone === 'rightTop' || zone === 'rightBottom' || zone === 'bottomRight' ? 'right' : 'left',
      anchor: (zone === 'leftTop' || zone === 'rightTop'
        ? 'top'
        : zone === 'leftBottom' || zone === 'rightBottom'
          ? 'middle'
          : 'bottom') as StripeButton['anchor'],
      label: t(view.labelKey),
      icon: view.icon,
      active: zones[zone] && active[zone] === view.id
    }))
  )

  const placeholderFor = (zone: ZoneId): React.ReactElement<unknown, typeof PanePlaceholder> => {
    const view = VIEWS[zone].find((item) => item.id === active[zone]) ?? VIEWS[zone][0]!
    return <PanePlaceholder title={t(view.labelKey)} />
  }

  return (
    <WorkbenchLayout
      zones={zones}
      sizes={sizes}
      stripeButtons={stripeButtons}
      onOpen={open}
      onResize={resize}
      onResetSize={resetSize}
      status={<StatusLabel text={t('workbench.ready')} />}
      slots={{
        editor: <PanePlaceholder title={t('workbench.editor')} />,
        leftTop: placeholderFor('leftTop'),
        leftBottom: placeholderFor('leftBottom'),
        rightTop: placeholderFor('rightTop'),
        rightBottom: placeholderFor('rightBottom'),
        bottomLeft: placeholderFor('bottomLeft'),
        bottomRight: placeholderFor('bottomRight')
      }}
    />
  )
}
