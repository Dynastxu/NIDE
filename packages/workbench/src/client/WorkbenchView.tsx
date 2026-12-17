import { useEffect, useState, type ReactElement } from 'react'
import {
  BookOpen,
  Circle,
  FileText,
  FolderTree,
  GitBranch,
  Info,
  Lightbulb,
  ListTree,
  Search
} from 'lucide-react'
import { useT } from '@nide/i18n'
import { defineTemplate } from '@nide/ui-contracts'
import { TabView, ToolWindow, ToolWindowTitle, type TabItem } from '@nide/ui'
import { Button } from '@nide/ui/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@nide/ui/components/ui/dialog'
import { CompendiumEntryView, ProjectExplorer, type ExplorerFile } from '@nide/project/client'
import { EditorFileView, preloadMonaco } from '@nide/editor/client'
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

/** 主视图打开的一个文本文件标签。 */
interface FileTab {
  kind: 'file'
  /** 标签 id（`file:<绝对路径>`） */
  id: string
  /** 标签标题 */
  title: string
  file: ExplorerFile
}

/** 主视图打开的一个图鉴条目标签（内容由 project 的 `CompendiumEntryView` 渲染）。 */
interface CompendiumEntryTab {
  kind: 'compendium-entry'
  /** 标签 id（已有条目 `compendium-entry:<file>`；新建草稿 `compendium-new:<bookDir>[:seq]`） */
  id: string
  /** 标签标题（新建时是"新建条目"，保存后换成条目的显示名） */
  title: string
  bookDir: string
  bookName: string
  /** 条目的 YAML 文件绝对路径；新建未保存时没有 */
  entryFile?: string
}

/** 中间主区的一个标签。 */
type WorkbenchTab = FileTab | CompendiumEntryTab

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
  /** 中间主区打开的标签（文件或图鉴条目，按打开顺序排）。 */
  const [tabs, setTabs] = useState<readonly WorkbenchTab[]>([])
  /** 当前选中的标签 id；没有打开标签时为 null。 */
  const [activeTabId, setActiveTabId] = useState<string | null>(null)
  /** 各标签是否有未保存更改（由 EditorFileView / CompendiumEntryView 的 onDirtyChange 上报）。 */
  const [dirtyTabs, setDirtyTabs] = useState<Readonly<Record<string, boolean>>>({})
  /** 点了未保存标签的关闭按钮后，等待用户确认的那个标签。 */
  const [pendingClose, setPendingClose] = useState<WorkbenchTab | null>(null)
  /** 图鉴条目在主视图保存 / 删除后递增，让左侧文件树重新扫描。 */
  const [explorerRefresh, setExplorerRefresh] = useState(0)

  // 工作台空闲时预加载 Monaco 运行时（不创建编辑器），让第一次双击文件不用等 chunk；
  // 最迟 2 秒后执行，避免一直不空闲时拖到用户打开文件之后。浏览器不支持时退回 500ms 定时。
  useEffect(() => {
    const preload = (): void => {
      preloadMonaco()
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 2000 })
      return () => {
        window.cancelIdleCallback(id)
      }
    }
    const timer = window.setTimeout(preload, 500)
    return () => {
      window.clearTimeout(timer)
    }
  }, [])

  /** 记下一个标签的未保存状态。 */
  const setTabDirty = (tabId: string, dirty: boolean): void => {
    setDirtyTabs((current) => (current[tabId] === dirty ? current : { ...current, [tabId]: dirty }))
  }

  /** 双击树里的文件：已经打开就切过去，否则新增一个标签并选中。 */
  const openFile = (file: ExplorerFile): void => {
    const id = `file:${file.path}`
    setTabs((current) =>
      current.some((tab) => tab.id === id)
        ? current
        : [...current, { kind: 'file', id, title: file.name, file }]
    )
    setActiveTabId(id)
  }

  /**
   * 打开图鉴条目的主视图标签（编辑已有条目，或新建草稿）。
   *
   * 已有条目若已经在某个标签里打开（包括"新建条目"保存后还是草稿标签），直接切过去，
   * 避免同一份 YAML 被两个视图同时编辑。
   */
  const openCompendiumEntry = (target: {
    bookDir: string
    bookName: string
    entryFile?: string
    title: string
  }): void => {
    let existingId: string | null = null
    if (target.entryFile !== undefined) {
      existingId =
        tabs.find((tab) => tab.kind === 'compendium-entry' && tab.entryFile === target.entryFile)
          ?.id ?? null
    } else {
      existingId =
        tabs.find(
          (tab) =>
            tab.kind === 'compendium-entry' &&
            tab.bookDir === target.bookDir &&
            tab.entryFile === undefined
        )?.id ?? null
    }

    let id =
      existingId ??
      (target.entryFile !== undefined
        ? `compendium-entry:${target.entryFile}`
        : `compendium-new:${target.bookDir}`)
    if (
      existingId === null &&
      target.entryFile === undefined &&
      tabs.some((tab) => tab.id === id)
    ) {
      // 同名的"新建条目"草稿保存后已经变成正式条目；再新建一份时换一个草稿 id
      id = `${id}:${Date.now()}`
    }
    if (existingId === null) {
      const tab: CompendiumEntryTab = {
        kind: 'compendium-entry',
        id,
        title: target.title,
        bookDir: target.bookDir,
        bookName: target.bookName,
        ...(target.entryFile !== undefined ? { entryFile: target.entryFile } : {})
      }
      setTabs((current) =>
        current.some((item) => item.id === tab.id) ? current : [...current, tab]
      )
    }
    setActiveTabId(id)
  }

  /** 真正关闭标签页；关的是当前标签就选右边一个，没有就选左边一个。 */
  const closeTabNow = (tabId: string): void => {
    const index = tabs.findIndex((tab) => tab.id === tabId)
    if (index < 0) return
    const next = tabs.filter((tab) => tab.id !== tabId)
    setTabs(next)
    setDirtyTabs((current) => {
      if (current[tabId] === undefined) return current
      const rest = { ...current }
      delete rest[tabId]
      return rest
    })
    if (activeTabId === tabId) {
      setActiveTabId(next[index]?.id ?? next[index - 1]?.id ?? null)
    }
  }

  /**
   * 标签页关闭：已保存直接关；未保存弹窗确认，选择"不保存并关闭"才关。
   *
   * 关闭行为由标签视图的提供者（这里是工作台）决定，`TabView` 只负责把点击交出来。
   */
  const closeTab = (tabId: string): void => {
    if (dirtyTabs[tabId]) {
      setPendingClose(tabs.find((tab) => tab.id === tabId) ?? null)
      return
    }
    closeTabNow(tabId)
  }

  /** 用户确认放弃未保存更改：关闭那个标签并收起弹窗。 */
  const discardAndClose = (): void => {
    if (!pendingClose) return
    closeTabNow(pendingClose.id)
    setPendingClose(null)
  }

  /** 章节在文件树里删除后：找到对应的文件标签并关闭。 */
  const handleFileDeleted = (path: string): void => {
    const tab = tabs.find((item) => item.kind === 'file' && item.file.path === path)
    if (tab) closeTabNow(tab.id)
  }

  /** 章节在文件树里重命名后：把打开着的标签改成新路径 / 新标题，并清理旧路径的脏标记。 */
  const handleFileRenamed = (oldPath: string, file: ExplorerFile): void => {
    const oldId = `file:${oldPath}`
    const newId = `file:${file.path}`
    setTabs((current) =>
      current.map((tab) =>
        tab.kind === 'file' && tab.file.path === oldPath
          ? { ...tab, id: newId, title: file.name, file: { ...tab.file, ...file } }
          : tab
      )
    )
    setActiveTabId((current) => (current === oldId ? newId : current))
    setDirtyTabs((current) => {
      if (current[oldId] === undefined) return current
      const rest = { ...current }
      delete rest[oldId]
      return rest
    })
  }

  /** 图鉴条目在主视图保存成功：更新标签标题 / 文件，让文件树重扫。 */
  const handleCompendiumSaved = (tabId: string, saved: { file: string; label: string }): void => {
    setTabs((current) =>
      current.map((tab) =>
        tab.kind === 'compendium-entry' && tab.id === tabId
          ? { ...tab, title: saved.label, entryFile: saved.file }
          : tab
      )
    )
    setDirtyTabs((current) => (current[tabId] ? { ...current, [tabId]: false } : current))
    setExplorerRefresh((current) => current + 1)
  }

  /** 图鉴条目在文件树里删除后：关闭对应的主视图标签。 */
  const handleCompendiumDeleted = (file: string): void => {
    const tab = tabs.find((item) => item.kind === 'compendium-entry' && item.entryFile === file)
    if (tab) closeTabNow(tab.id)
    setExplorerRefresh((current) => current + 1)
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
        <ProjectExplorer
          onOpenFile={openFile}
          onFileRenamed={handleFileRenamed}
          onFileDeleted={handleFileDeleted}
          onOpenCompendiumEntry={openCompendiumEntry}
          onCompendiumEntryDeleted={handleCompendiumDeleted}
          refreshToken={explorerRefresh}
        />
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

  /**
   * 每个打开的文件 / 图鉴条目是一个标签页：icon、标题、内容。
   *
   * 文件用 `@nide/editor` 的 Monaco 外壳；图鉴条目用 `@nide/project` 提供的主视图
   * `CompendiumEntryView`。是否已保存通过更换关闭 icon 表示：已保存用 TabView 默认的 ×，
   * 有未保存更改时换成实心圆点；关闭时由 `closeTab` 决定直接关闭还是弹窗确认。
   */
  const tabItems: readonly TabItem[] = tabs.map((tab) => ({
    id: tab.id,
    title: tab.title,
    icon: tab.kind === 'file' ? <FileText /> : <BookOpen />,
    ...(dirtyTabs[tab.id] ? { closeIcon: <Circle className="size-2.5 fill-current" /> } : {}),
    content:
      tab.kind === 'file' ? (
        <EditorFileView
          path={tab.file.path}
          label={tab.file.name}
          language={tab.file.language}
          onDirtyChange={(dirty) => {
            setTabDirty(tab.id, dirty)
          }}
        />
      ) : (
        <CompendiumEntryView
          bookDir={tab.bookDir}
          {...(tab.entryFile !== undefined ? { entryFile: tab.entryFile } : {})}
          onDirtyChange={(dirty) => {
            setTabDirty(tab.id, dirty)
          }}
          onSaved={(saved) => {
            handleCompendiumSaved(tab.id, saved)
          }}
        />
      )
  }))

  return (
    <>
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
                activeId={activeTabId}
                onSelect={setActiveTabId}
                onClose={closeTab}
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
      <Dialog
        open={pendingClose !== null}
        onOpenChange={(open) => {
          if (!open) setPendingClose(null)
        }}
      >
        <DialogContent showCloseButton>
          <DialogHeader>
            <DialogTitle>{t('workbench.editor.unsavedTitle')}</DialogTitle>
            <DialogDescription>
              {t('workbench.editor.unsavedDescription', { name: pendingClose?.title ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPendingClose(null)
              }}
            >
              {t('workbench.editor.cancel')}
            </Button>
            <Button size="sm" onClick={discardAndClose}>
              {t('workbench.editor.discardAndClose')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
