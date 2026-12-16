import { useState, type ReactElement } from 'react'
import { FileText, FolderTree, GitBranch, Info, Lightbulb, ListTree, Search } from 'lucide-react'
import { useT } from '@nide/i18n'
import { defineTemplate } from '@nide/ui-contracts'
import { TabView, ToolWindow, ToolWindowTitle, type TabItem } from '@nide/ui'
import { ProjectExplorer, type ExplorerFile } from '@nide/project/client'
import { EditorFileView } from '@nide/editor/client'
import { StatusLabel, WorkbenchLayout, type StripeButton, type ZoneId } from './WorkbenchLayout.tsx'

/** 中间主区一个文件都没打开时的空状态。 */
const EditorEmpty = defineTemplate({ name: 'EditorEmpty' }, () => {
  const t = useT()
  return (
    <div
      role="status"
      className="text-muted-foreground flex h-full items-center justify-center p-4 text-xs"
    >
      {t('workbench.editor.empty')}
    </div>
  )
})

/** 一个区域视图的按钮定义。 */
export interface ViewDefinition {
  /** 视图 id（同一区域内唯一） */
  id: string
  /** 按钮/标题文案的词条 key */
  labelKey: string
  /** 按钮图标 */
  icon: React.ReactNode
}

/**
 * 占位/示例视图（六个区各两个）。
 *
 * **只留作以后调试用，运行时不执行**：不注册按钮、不渲染内容、不参与默认布局。
 * 要临时启用某个示例，把它加回下面的 `VIEWS` 即可。
 */
export const DEBUG_SAMPLE_VIEWS: Record<ZoneId, readonly ViewDefinition[]> = {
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

/**
 * 真正启用的视图：只放已实现的。
 *
 * 现在只有左上的文件树；其他区域留空（没有按钮、不显示内容），
 * 等对应能力包实现了再往里加。
 */
const VIEWS: Partial<Record<ZoneId, readonly ViewDefinition[]>> = {
  leftTop: [{ id: 'explorer', labelKey: 'workbench.explorer', icon: <FolderTree /> }]
}

/** 每个区当前激活的视图（没有视图的区不需要）。 */
const DEFAULT_ACTIVE: Readonly<Partial<Record<ZoneId, string>>> = {
  leftTop: 'explorer'
}

/** 默认展开：只有实现了视图的左上区。 */
const INITIAL_ZONES: Readonly<Record<ZoneId, boolean>> = {
  leftTop: true,
  leftBottom: false,
  rightTop: false,
  rightBottom: false,
  bottomLeft: false,
  bottomRight: false
}

/**
 * 工作台窗口的界面。
 *
 * 布局状态（哪些区展开、每个区当前是哪个视图、各尺寸）属于窗口，放在这里；
 * `WorkbenchLayout` 只接收结果并摆放。七视图的内容由其他能力包贡献。
 */
export function WorkbenchView(): ReactElement {
  const t = useT()
  const [zones, setZones] = useState<Record<ZoneId, boolean>>({ ...INITIAL_ZONES })
  const [active, setActive] = useState<Partial<Record<ZoneId, string>>>({ ...DEFAULT_ACTIVE })
  /** 中间主区打开的文件（按打开顺序排的标签页）。 */
  const [openedFiles, setOpenedFiles] = useState<readonly ExplorerFile[]>([])
  /** 当前选中的标签 id（文件路径）；没有打开文件时为 null。 */
  const [activeFile, setActiveFile] = useState<string | null>(null)

  /** 双击树里的文件：已经打开就切过去，否则新增一个标签并选中。 */
  const openFile = (file: ExplorerFile): void => {
    setOpenedFiles((current) =>
      current.some((item) => item.path === file.path) ? current : [...current, file]
    )
    setActiveFile(file.path)
  }

  /** 关闭标签页；关的是当前标签就选右边一个，没有就选左边一个。 */
  const closeFile = (path: string): void => {
    const index = openedFiles.findIndex((item) => item.path === path)
    if (index < 0) return
    const next = openedFiles.filter((item) => item.path !== path)
    setOpenedFiles(next)
    if (activeFile === path) {
      setActiveFile(next[index]?.path ?? next[index - 1]?.path ?? null)
    }
  }

  /** 点按钮：同一按钮再点收起；否则打开该区并切到这个视图。 */
  const open = (zone: ZoneId, viewId: string): void => {
    setZones((current) => {
      const shown = current[zone] && active[zone] === viewId
      return { ...current, [zone]: !shown }
    })
    setActive((current) => ({ ...current, [zone]: viewId }))
  }

  const stripeButtons: readonly StripeButton[] = (
    Object.entries(VIEWS) as [ZoneId, readonly ViewDefinition[] | undefined][]
  ).flatMap(([zone, views]) =>
    (views ?? []).map((view) => ({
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

  /**
   * 每个区域视图都套 ToolWindow（标题栏 + 内容）；中间主视图是例外，直接放内容。
   * 没有启用视图的区域返回 `null`：不渲染工具窗，也不显示空标题栏。
   */
  const zoneView = (zone: ZoneId): ReactElement<unknown, typeof ToolWindow> | null => {
    const views = VIEWS[zone]
    if (!views || views.length === 0) return null

    const view = views.find((item) => item.id === active[zone]) ?? views[0]!
    const label = t(view.labelKey)
    const content =
      zone === 'leftTop' && view.id === 'explorer' ? (
        <ProjectExplorer onOpenFile={openFile} />
      ) : null

    return (
      <ToolWindow
        onClose={() => {
          setZones((current) => ({ ...current, [zone]: false }))
        }}
        slots={{
          title: <ToolWindowTitle text={label} />,
          actions: null,
          content
        }}
      />
    )
  }

  /** 每个打开的文件是一个标签页：icon、标题、内容（编辑器视图）；关闭用默认 ×。 */
  const tabItems: readonly TabItem[] = openedFiles.map((file) => ({
    id: file.path,
    title: file.name,
    icon: <FileText />,
    content: <EditorFileView path={file.path} label={file.name} language={file.language} />
  }))

  return (
    <WorkbenchLayout
      zones={zones}
      stripeButtons={stripeButtons}
      onOpen={open}
      status={<StatusLabel text={t('workbench.ready')} />}
      slots={{
        editor:
          tabItems.length > 0 ? (
            <TabView
              tabs={tabItems}
              activeId={activeFile}
              onSelect={setActiveFile}
              onClose={closeFile}
            />
          ) : (
            <EditorEmpty />
          ),
        leftTop: zoneView('leftTop'),
        leftBottom: zoneView('leftBottom'),
        rightTop: zoneView('rightTop'),
        rightBottom: zoneView('rightBottom'),
        bottomLeft: zoneView('bottomLeft'),
        bottomRight: zoneView('bottomRight')
      }}
    />
  )
}
