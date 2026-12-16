import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { BookOpen, FilePlus, FileText, Folder, Lightbulb } from 'lucide-react'
import { useHost } from '@nide/sdk'
import { defineTemplate } from '@nide/ui-contracts'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@nide/ui/components/ui/empty'
import { Tree, type TreeMenuItem, type TreeNode } from '@nide/ui'
import { useT } from '@nide/i18n'

/**
 * 工作台的文件树视图（project 的 client 半）。
 *
 * 数据来自 `project.scan`；树本身是可复用的 `@nide/ui` `Tree`，这里只做数据 → 节点的转换。
 */

/** 扫描结果里的章节节点（只需展示字段）。 */
interface ScanChapter {
  kind: 'volume' | 'chapter' | 'group'
  id?: string
  name?: string
  dir?: string
  children?: ScanChapter[]
}

/** 扫描结果里的图鉴节点。 */
interface ScanCompendium {
  kind: 'compendium'
  dir: string
  name: string
  children: ScanCompendium[]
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

/** 图鉴树 → 树节点。 */
function compendiumNodes(nodes: readonly ScanCompendium[]): TreeNode[] {
  return nodes.map((node) => ({
    id: `compendium:${node.dir}`,
    label: node.name,
    icon: <BookOpen />,
    children: compendiumNodes(node.children)
  }))
}

/**
 * 项目文件树（工作台视图）。
 *
 * 没有打开项目时显示空状态；有项目时按"章节 / 图鉴 / 线索"三组展示。
 */
export const ProjectExplorer = defineTemplate({ name: 'ProjectExplorer' }, (): ReactElement => {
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
  }, [reload])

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

  /**
   * 右键菜单：章节一侧（章节分组、章节节点、空白处）给"新建章节"；
   * 图鉴 / 线索还没有新建能力，返回空数组不弹菜单。
   */
  const menuItems = (node: TreeNode | null): readonly TreeMenuItem[] => {
    const id = node?.id ?? ''
    const inChapters =
      node === null ||
      id === 'section:chapters' ||
      id.startsWith('chapter:') ||
      id.startsWith('dir:')
    if (!inChapters) return []

    return [
      {
        id: 'new-chapter',
        label: t('project.explorer.newChapter'),
        icon: <FilePlus />,
        onSelect: createChapter
      }
    ]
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

  return (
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
      menuItems={menuItems}
    />
  )
})

export default ProjectExplorer
