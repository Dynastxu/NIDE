import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { BookOpen, FilePlus, FileText, Folder, Lightbulb, Pencil, Trash2 } from 'lucide-react'
import { useHost } from '@nide/sdk'
import { defineTemplate, type MenuItem } from '@nide/ui-contracts'
import { Button } from '@nide/ui/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@nide/ui/components/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@nide/ui/components/ui/empty'
import { Input } from '@nide/ui/components/ui/input'
import { Label } from '@nide/ui/components/ui/label'
import { Tree, type TreeNode } from '@nide/ui'
import { useT } from '@nide/i18n'
import { CompendiumBookDialog, CompendiumEntryDeleteDialog } from './CompendiumDialogs.tsx'
import type { ScanCompendium, ScanCompendiumEntry } from './compendium-types.ts'

/**
 * 工作台的文件树视图（project 的 client 半）。
 *
 * 数据来自 `project.scan`；树本身是可复用的 `@nide/ui` `Tree`，这里只做数据 → 节点的转换。
 */

/** 扫描结果里的章节节点（只需展示与打开所需的字段）。 */
interface ScanChapter {
  kind: 'volume' | 'chapter' | 'group'
  id?: string
  name?: string
  dir?: string
  file?: string
  children?: ScanChapter[]
}

/** 扫描结果里的线索。 */
interface ScanClue {
  file: string
  name: string
}

/** `project.scan` 的返回值（客户端只关心展示所需字段）。 */
interface ProjectScan {
  chapters: ScanChapter[]
  compendiums: ScanCompendium[]
  clues: ScanClue[]
  errors: { file: string; message: string }[]
}

/** 一个章节节点的稳定 id（卷/章有业务 id，分组只有目录）。 */
function chapterId(node: ScanChapter): string {
  if (node.id) return `chapter:${node.id}`
  if (node.dir) return `dir:${node.dir}`
  return `chapter:${node.name ?? 'unknown'}`
}

/** 章节树 → 树节点。 */
function chapterNodes(nodes: readonly ScanChapter[]): TreeNode[] {
  return nodes.map((node) => ({
    id: chapterId(node),
    label: node.name ?? node.dir ?? '未命名',
    icon: node.kind === 'chapter' ? <FileText /> : <Folder />,
    children: node.children ? chapterNodes(node.children) : undefined
  }))
}

/** 图鉴树 → 树节点：图鉴本下先列条目，再列嵌套的子图鉴本。 */
function compendiumNodes(nodes: readonly ScanCompendium[]): TreeNode[] {
  return nodes.map((node) => ({
    id: `compendium:${node.dir}`,
    label: node.name,
    icon: <BookOpen />,
    children: [
      ...node.entries.map((entry) => ({
        id: `compendium-entry:${entry.file}`,
        label: entry.label,
        icon: <FileText />
      })),
      ...compendiumNodes(node.children)
    ]
  }))
}

/**
 * 按树节点 id 在某本图鉴（或它的嵌套子图鉴）里找条目。
 *
 * @param nodes - 图鉴树
 * @param treeId - `compendium-entry:<file>` 形式的树节点 id
 * @returns 所属图鉴本与条目；找不到时为 `null`
 */
function findCompendiumEntry(
  nodes: readonly ScanCompendium[],
  treeId: string
): { book: ScanCompendium; entry: ScanCompendiumEntry } | null {
  for (const node of nodes) {
    for (const entry of node.entries) {
      if (`compendium-entry:${entry.file}` === treeId) return { book: node, entry }
    }
    const found = findCompendiumEntry(node.children, treeId)
    if (found) return found
  }
  return null
}

/**
 * 按 `compendium:<dir>` 树节点 id 递归找图鉴本。
 *
 * @param nodes - 图鉴树
 * @param treeId - 树节点 id
 * @returns 图鉴本；找不到时为 `null`
 */
function findCompendium(nodes: readonly ScanCompendium[], treeId: string): ScanCompendium | null {
  for (const node of nodes) {
    if (`compendium:${node.dir}` === treeId) return node
    const found = findCompendium(node.children, treeId)
    if (found) return found
  }
  return null
}

/** 在章节树里按树节点 id 找一个可打开的章节正文文件。 */
function findChapterFile(nodes: readonly ScanChapter[], treeId: string): ScanChapter | null {
  for (const node of nodes) {
    if (node.kind === 'chapter' && node.file && chapterId(node) === treeId) return node
    if (node.children) {
      const found = findChapterFile(node.children, treeId)
      if (found) return found
    }
  }
  return null
}

/** 双击文件节点时要打开的文件。 */
export interface ExplorerFile {
  /** 文件绝对路径（交给 `editor.read`） */
  path: string
  /** 标签标题（章节名 / 线索名） */
  name: string
  /** Monaco 语言 id；不传由编辑器按扩展名推断 */
  language?: string
}

/** `ProjectExplorer` 模板的属性。 */
export interface ProjectExplorerProps {
  /** 双击一个可打开的文件（章节正文 / 线索 YAML）时调用 */
  onOpenFile?: (file: ExplorerFile) => void
  /** 章节重命名成功后调用：`oldPath` 是旧正文路径，`file` 是改好的新路径与名字（工作台据此更新打开着的标签） */
  onFileRenamed?: (oldPath: string, file: ExplorerFile) => void
  /** 章节删除成功后调用：`path` 是被删的正文路径（工作台据此关闭对应标签） */
  onFileDeleted?: (path: string) => void
  /** 请求在工作台主视图打开图鉴条目编辑视图（`entryFile` 为空表示新建；`title` 是标签标题） */
  onOpenCompendiumEntry?: (target: {
    bookDir: string
    bookName: string
    entryFile?: string
    title: string
  }) => void
  /** 图鉴条目删除成功后调用：`file` 是被删的条目 YAML（工作台据此关闭对应标签） */
  onCompendiumEntryDeleted?: (file: string) => void
  /** 外部刷新令牌；图鉴条目在主视图保存后递增，让文件树重新扫描 */
  refreshToken?: number
}

/**
 * 项目文件树（工作台视图）。
 *
 * 没有打开项目时显示空状态；有项目时按"章节 / 图鉴 / 线索"三组展示。
 * 右键菜单是上下文相关的：只有"章节"分组行有"新建章节"；章节行有"重命名 / 删除"；
 * 空白处和其它节点不弹菜单。双击章节正文 / 线索文件调 `onOpenFile`（只报路径，
 * 读文件由编辑器的 RPC 做，本包不碰文件读写）。
 */
export const ProjectExplorer = defineTemplate<ProjectExplorerProps>(
  { name: 'ProjectExplorer' },
  (props): ReactElement => {
    const t = useT()
    const host = useHost()
    const [scan, setScan] = useState<ProjectScan | null | 'loading'>('loading')
    const [error, setError] = useState<string | null>(null)
    const [expanded, setExpanded] = useState<readonly string[]>([
      'section:chapters',
      'section:compendiums',
      'section:clues'
    ])
    const [selected, setSelected] = useState<string | null>(null)
    /** 正在重命名的章节（null 表示没开弹窗）。 */
    const [renameTarget, setRenameTarget] = useState<{
      id: string
      file: string
      name: string
    } | null>(null)
    /** 重命名输入框的值。 */
    const [renameValue, setRenameValue] = useState('')
    /** 等待确认删除的章节。 */
    const [deleteTarget, setDeleteTarget] = useState<{
      id: string
      file: string
      name: string
    } | null>(null)
    /** 重命名 / 删除弹窗里的错误文字。 */
    const [actionError, setActionError] = useState<string | null>(null)
    /** 新建 / 编辑图鉴本字段表的对话框；`book` 为空表示新建。 */
    const [bookDialog, setBookDialog] = useState<{ book?: ScanCompendium } | null>(null)
    /** 等待确认删除的图鉴条目。 */
    const [entryDeleteTarget, setEntryDeleteTarget] = useState<ScanCompendiumEntry | null>(null)

    /** 请求工作台在中间主视图打开某本图鉴的条目编辑视图。 */
    const openCompendiumEntry = (book: ScanCompendium, entry?: ScanCompendiumEntry): void => {
      props.onOpenCompendiumEntry?.({
        bookDir: book.dir,
        bookName: book.name,
        ...(entry ? { entryFile: entry.file } : {}),
        title: entry ? entry.label : t('project.compendium.entry.titleCreate')
      })
    }

    /** 重新扫描当前项目（新建章节之后也靠它刷新树）。 */
    const reload = useCallback((): void => {
      void host
        .invoke<ProjectScan | null>('project', 'scan')
        .then((result) => {
          setScan(result)
          setError(null)
        })
        .catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : String(reason))
          setScan(null)
        })
    }, [host])

    useEffect(() => {
      reload()
    }, [reload, props.refreshToken])

    /** 在章节根目录新建一章（空的 .md + 同名 .yaml），成功后重扫并选中它。 */
    const createChapter = useCallback((): void => {
      void (async () => {
        try {
          const result = await host.invoke<{
            ok: boolean
            reason?: string
            detail?: string
            chapter?: { id: string }
          }>('project', 'createChapter')
          if (!result.ok) {
            setError(
              t('project.explorer.createFailed', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          setExpanded((current) =>
            current.includes('section:chapters') ? current : [...current, 'section:chapters']
          )
          if (result.chapter) setSelected(`chapter:${result.chapter.id}`)
          reload()
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason))
        }
      })()
    }, [host, reload, t])

    /** 打开重命名弹窗（带出当前名字）。 */
    const startRename = (chapter: { id: string; file: string; name: string }): void => {
      setActionError(null)
      setRenameValue(chapter.name)
      setRenameTarget(chapter)
    }

    /** 提交重命名：成功后通知工作台更新打开着的标签，并重扫。 */
    const confirmRename = (): void => {
      if (!renameTarget) return
      void (async () => {
        try {
          const result = await host.invoke<{
            ok: boolean
            reason?: string
            detail?: string
            chapter?: { id: string; name: string; file: string }
          }>('project', 'renameChapter', renameTarget.id, renameValue)
          if (!result.ok || !result.chapter) {
            setActionError(
              t('project.explorer.renameFailed', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          const renamed = {
            id: result.chapter.id,
            name: result.chapter.name,
            file: result.chapter.file
          }
          setRenameTarget(null)
          setActionError(null)
          setSelected(`chapter:${renamed.id}`)
          props.onFileRenamed?.(renameTarget.file, {
            path: renamed.file,
            name: renamed.name,
            language: 'markdown'
          })
          reload()
        } catch (reason) {
          setActionError(reason instanceof Error ? reason.message : String(reason))
        }
      })()
    }

    /** 提交删除：成功后通知工作台关闭对应标签，并重扫。 */
    const confirmDelete = (): void => {
      if (!deleteTarget) return
      void (async () => {
        try {
          const result = await host.invoke<{
            ok: boolean
            reason?: string
            detail?: string
          }>('project', 'deleteChapter', deleteTarget.id)
          if (!result.ok) {
            setActionError(
              t('project.explorer.deleteFailed', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          const wasSelected = selected === `chapter:${deleteTarget.id}`
          setDeleteTarget(null)
          setActionError(null)
          if (wasSelected) setSelected(null)
          props.onFileDeleted?.(deleteTarget.file)
          reload()
        } catch (reason) {
          setActionError(reason instanceof Error ? reason.message : String(reason))
        }
      })()
    }

    /**
     * 上下文相关的右键菜单：
     * - "章节"分组行 → 新建章节；章节行 → 重命名 / 删除；
     * - "图鉴"分组行 → 新建图鉴本；图鉴本行 → 新建条目 / 编辑字段；
     * - 图鉴条目行 → 编辑 / 删除；
     * - 空白处（node 为 null）与其它节点 → 不弹菜单。
     */
    const menuItems = (node: TreeNode | null): readonly MenuItem[] => {
      if (node === null) return []

      if (node.id === 'section:compendiums') {
        return [
          {
            id: 'new-compendium',
            label: t('project.explorer.newCompendium'),
            group: 'create',
            priority: 20,
            icon: <BookOpen />,
            action: () => {
              setBookDialog({})
            }
          }
        ]
      }

      if (node.id.startsWith('compendium-entry:')) {
        if (!scan || scan === 'loading') return []
        const found = findCompendiumEntry(scan.compendiums, node.id)
        if (!found) return []
        return [
          {
            id: 'edit-compendium-entry',
            label: t('project.explorer.editEntry'),
            group: 'edit',
            priority: 20,
            icon: <Pencil />,
            action: () => {
              openCompendiumEntry(found.book, found.entry)
            }
          },
          {
            id: 'delete-compendium-entry',
            label: t('project.explorer.deleteEntry'),
            group: 'danger',
            priority: 0,
            icon: <Trash2 />,
            action: () => {
              setEntryDeleteTarget(found.entry)
            }
          }
        ]
      }

      if (node.id.startsWith('compendium:')) {
        if (!scan || scan === 'loading') return []
        const book = findCompendium(scan.compendiums, node.id)
        if (!book) return []
        return [
          {
            id: 'new-compendium-entry',
            label: t('project.explorer.newEntry'),
            group: 'create',
            priority: 20,
            icon: <FilePlus />,
            action: () => {
              openCompendiumEntry(book)
            }
          },
          {
            id: 'edit-compendium-fields',
            label: t('project.explorer.editFields'),
            group: 'edit',
            priority: 10,
            icon: <Pencil />,
            action: () => {
              setBookDialog({ book })
            }
          }
        ]
      }

      if (node.id === 'section:chapters') {
        return [
          {
            id: 'new-chapter',
            label: t('project.explorer.newChapter'),
            group: 'create',
            priority: 20,
            icon: <FilePlus />,
            action: createChapter
          }
        ]
      }

      if (node.id.startsWith('chapter:')) {
        if (!scan || scan === 'loading') return []
        const chapter = findChapterFile(scan.chapters, node.id)
        if (!chapter) return []
        const { id, file, name } = chapter
        if (!id || !file || !name) return []
        const target = { id, file, name }
        return [
          {
            id: 'rename-chapter',
            label: t('project.explorer.renameChapter'),
            group: 'edit',
            priority: 20,
            icon: <Pencil />,
            action: () => {
              startRename(target)
            }
          },
          {
            id: 'delete-chapter',
            label: t('project.explorer.deleteChapter'),
            group: 'danger',
            priority: 0,
            icon: <Trash2 />,
            action: () => {
              setActionError(null)
              setDeleteTarget(target)
            }
          }
        ]
      }

      return []
    }

    if (error) {
      return (
        <Empty className="border-0">
          <EmptyHeader>
            <EmptyTitle>{t('project.explorer.error')}</EmptyTitle>
            <EmptyDescription>{error}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }

    if (scan === 'loading') {
      return <p className="text-muted-foreground p-3 text-xs">{t('project.explorer.loading')}</p>
    }

    if (!scan) {
      return (
        <Empty className="border-0">
          <EmptyHeader>
            <EmptyTitle>{t('project.explorer.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('project.explorer.emptyDescription')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }

    const items: TreeNode[] = [
      {
        id: 'section:chapters',
        label: t('project.explorer.chapters'),
        icon: <Folder />,
        children: chapterNodes(scan.chapters)
      },
      {
        id: 'section:compendiums',
        label: t('project.explorer.compendiums'),
        icon: <BookOpen />,
        children: compendiumNodes(scan.compendiums)
      },
      {
        id: 'section:clues',
        label: t('project.explorer.clues'),
        icon: <Lightbulb />,
        children: scan.clues.map((clue) => ({
          id: `clue:${clue.file}`,
          label: clue.name,
          icon: <FileText />
        }))
      }
    ]

    /** 双击：章节正文打开 `.md`，线索打开自己的 YAML；目录 / 分组 / 图鉴不打开。 */
    const activate = (id: string): void => {
      if (id.startsWith('compendium-entry:')) {
        const found = findCompendiumEntry(scan.compendiums, id)
        if (found) openCompendiumEntry(found.book, found.entry)
        return
      }
      if (id.startsWith('compendium:')) {
        const book = findCompendium(scan.compendiums, id)
        if (book) setBookDialog({ book })
        return
      }
      if (id.startsWith('chapter:')) {
        const chapter = findChapterFile(scan.chapters, id)
        if (chapter?.file) {
          props.onOpenFile?.({
            path: chapter.file,
            name: chapter.name ?? '未命名',
            language: 'markdown'
          })
        }
        return
      }
      if (id.startsWith('clue:')) {
        const clue = scan.clues.find((item) => `clue:${item.file}` === id)
        if (clue) props.onOpenFile?.({ path: clue.file, name: clue.name, language: 'plaintext' })
      }
    }

    return (
      <>
        <Tree
          items={items}
          expanded={expanded}
          selected={selected}
          onToggle={(id) => {
            setExpanded((current) =>
              current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
            )
          }}
          onSelect={setSelected}
          onActivate={activate}
          menuItems={menuItems}
          menuId="project.explorer"
        />

        <Dialog
          open={renameTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setRenameTarget(null)
              setActionError(null)
            }
          }}
        >
          <DialogContent showCloseButton>
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault()
                confirmRename()
              }}
            >
              <DialogHeader>
                <DialogTitle>{t('project.explorer.renameTitle')}</DialogTitle>
                <DialogDescription>{t('project.explorer.renameDescription')}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="explorer-rename-input">{t('project.explorer.renameLabel')}</Label>
                <Input
                  id="explorer-rename-input"
                  value={renameValue}
                  onChange={(event) => {
                    setRenameValue(event.currentTarget.value)
                  }}
                  placeholder={t('project.explorer.renamePlaceholder')}
                  autoComplete="off"
                />
              </div>
              {actionError ? (
                <p role="alert" className="text-destructive text-xs">
                  {actionError}
                </p>
              ) : null}
              <DialogFooter>
                <DialogClose render={<Button variant="outline" size="sm" />}>
                  {t('project.explorer.cancel')}
                </DialogClose>
                <Button type="submit" size="sm">
                  {t('project.explorer.renameConfirm')}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTarget(null)
              setActionError(null)
            }
          }}
        >
          <DialogContent showCloseButton>
            <DialogHeader>
              <DialogTitle>{t('project.explorer.deleteTitle')}</DialogTitle>
              <DialogDescription>
                {t('project.explorer.deleteDescription', { name: deleteTarget?.name ?? '' })}
              </DialogDescription>
            </DialogHeader>
            {actionError ? (
              <p role="alert" className="text-destructive text-xs">
                {actionError}
              </p>
            ) : null}
            <DialogFooter>
              <DialogClose render={<Button variant="outline" size="sm" />}>
                {t('project.explorer.cancel')}
              </DialogClose>
              <Button variant="destructive" size="sm" onClick={confirmDelete}>
                {t('project.explorer.deleteConfirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {bookDialog ? (
          <CompendiumBookDialog
            {...(bookDialog.book ? { book: bookDialog.book } : {})}
            onClose={() => {
              setBookDialog(null)
            }}
            onSaved={() => {
              setBookDialog(null)
              reload()
            }}
          />
        ) : null}

        {entryDeleteTarget ? (
          <CompendiumEntryDeleteDialog
            entry={entryDeleteTarget}
            onClose={() => {
              setEntryDeleteTarget(null)
            }}
            onSaved={() => {
              props.onCompendiumEntryDeleted?.(entryDeleteTarget.file)
              setEntryDeleteTarget(null)
              reload()
            }}
          />
        ) : null}
      </>
    )
  }
)

export default ProjectExplorer
