import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { useT } from '@nide/i18n'
import {
  defineTemplate,
  formatShortcut,
  groupMenuItems,
  resolveMenuText,
  sortMenuItems,
  useMenu,
  type MenuGroup,
  type MenuItem
} from '@nide/ui-contracts'

/** 树节点。 */
export interface TreeNode {
  /** 稳定 id（展开/选中都按它） */
  id: string
  /** 显示文字 */
  label: string
  /** 可选图标 */
  icon?: ReactNode
  /** 子节点；没有或为空表示叶子 */
  children?: readonly TreeNode[]
  /** 右侧的补充说明（比如"library root"） */
  hint?: string
}

/** 菜单弹出的位置（视口坐标，`position: fixed`）。 */
export interface TreeMenuPoint {
  /** 距视口左边的像素 */
  x: number
  /** 距视口上边的像素 */
  y: number
}

/** 树右键菜单的属性。 */
export interface TreeMenuProps {
  /** 菜单项（与顶栏菜单同一套 MenuItem 约定）；空数组不弹菜单 */
  items: readonly MenuItem[]
  /** 弹出位置 */
  at: TreeMenuPoint
  /** 关闭菜单（点菜单项也会先调用它） */
  onClose: () => void
}

/** 快捷键显示文本；写法有误时退回原字符串。 */
function shortcutText(keys: string | undefined): string | undefined {
  if (!keys) return undefined
  try {
    return formatShortcut(keys)
  } catch {
    return keys
  }
}

/** 菜单里的图标槽。 */
function MenuIcon(props: { children?: ReactNode }): ReactNode {
  return (
    <span
      className="flex size-4 shrink-0 items-center justify-center [&>svg]:size-3.5"
      aria-hidden="true"
    >
      {props.children}
    </span>
  )
}

/** 递归渲染若干组条目（右键菜单用）；组间只用分割线。 */
function TreeMenuGroups(props: {
  groups: readonly MenuGroup[]
  onClose: () => void
  t: (key: string) => string
  nested?: boolean
}): ReactNode {
  return props.groups.map((group, groupIndex) => (
    <Fragment key={`${group.id}:${groupIndex}`}>
      {groupIndex > 0 ? (
        <div
          role="separator"
          aria-orientation="horizontal"
          data-slot="tree-menu-separator"
          className="bg-border -mx-1 my-1 h-px"
        />
      ) : null}
      {group.items.map((item) => (
        <TreeMenuEntry
          key={item.id}
          item={item}
          onClose={props.onClose}
          t={props.t}
          nested={props.nested === true}
        />
      ))}
    </Fragment>
  ))
}

/** 一条右键菜单项；有子菜单时悬停/点击展开。 */
function TreeMenuEntry(props: {
  item: MenuItem
  onClose: () => void
  t: (key: string) => string
  nested: boolean
}): ReactNode {
  const { item, t } = props
  const [open, setOpen] = useState(false)
  const label = resolveMenuText(item.label, t)
  const shortcut = shortcutText(item.shortcut)
  const submenu = item.submenu && item.submenu.length > 0 ? groupMenuItems(item.submenu) : null

  const itemButton = (
    <button
      type="button"
      role="menuitem"
      disabled={item.disabled === true}
      aria-haspopup={submenu ? 'menu' : undefined}
      aria-expanded={submenu ? open : undefined}
      className="hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground flex w-full items-center gap-1.5 rounded-sm px-2 py-1 text-left text-xs outline-hidden disabled:pointer-events-none disabled:opacity-50"
      onClick={() => {
        if (submenu) {
          setOpen((current) => !current)
          return
        }
        props.onClose()
        item.action?.()
      }}
    >
      <MenuIcon>{item.icon}</MenuIcon>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {shortcut ? (
        <span className="text-muted-foreground ml-auto shrink-0 pl-3 text-[10px] tracking-wide">
          {shortcut}
        </span>
      ) : null}
      {submenu ? <ChevronRight className="text-muted-foreground size-3.5 shrink-0" /> : null}
    </button>
  )

  if (!submenu) return itemButton

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        setOpen(true)
      }}
      onMouseLeave={() => {
        setOpen(false)
      }}
    >
      {itemButton}
      {open ? (
        <div
          role="menu"
          data-slot="tree-menu"
          className="bg-popover text-popover-foreground border-border absolute top-0 left-full z-50 min-w-36 rounded-md border p-1 shadow-md"
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          <TreeMenuGroups groups={submenu} onClose={props.onClose} t={t} nested />
        </div>
      ) : null}
    </div>
  )
}

/**
 * 树右键菜单（终态模板）。
 *
 * 与顶栏菜单共用 `MenuItem` 约定：分组、组内 priority 降序、组间分割线、图标、快捷键、
 * 子菜单。定位、关闭与点击后的动作由 `Tree` 负责；按钮用 `menuitem` 角色。
 */
export const TreeMenu = defineTemplate<TreeMenuProps>({ name: 'TreeMenu' }, (props) => {
  const t = useT()
  const groups = groupMenuItems(props.items)
  return (
    <div
      role="menu"
      data-slot="tree-menu"
      className="bg-popover text-popover-foreground border-border fixed z-50 min-w-36 rounded-md border p-1 shadow-md"
      style={{ left: `${props.at.x}px`, top: `${props.at.y}px` }}
      onContextMenu={(event) => {
        // 在菜单上再点右键不该把菜单挪走或重开
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <TreeMenuGroups groups={groups} onClose={props.onClose} t={t} />
    </div>
  )
})

/** 树视图的属性。 */
export interface TreeProps {
  /** 根节点列表 */
  items: readonly TreeNode[]
  /** 已展开的节点 id */
  expanded?: readonly string[]
  /** 当前选中的节点 id */
  selected?: string | null
  /** 展开/收起一个节点 */
  onToggle?: (id: string) => void
  /** 选中一个节点 */
  onSelect?: (id: string) => void
  /** 双击一个节点（打开 / 激活；文件树用它打开文件） */
  onActivate?: (id: string) => void
  /**
   * 右键某个节点（`node`）或树里空白处（`null`）时给出菜单项。
   *
   * 返回空数组（或不传）表示这里不弹菜单。
   */
  menuItems?: (node: TreeNode | null) => readonly MenuItem[]
  /**
   * 这个右键菜单的字符串 id。
   *
   * 其他包可以用 `menus.register({ id, items })` 向同一 id 的菜单插入条目；本地
   * `menuItems` 与注册表条目合并后按分组 / priority 排序（同 id 本地覆盖注册表）。
   */
  menuId?: string
}

/**
 * 树状结构视图（可复用，ADR 0027）。
 *
 * 只负责展示与交互（展开/选中都通过 props 受控），数据与业务在调用方；
 * 因此项目文件树、大纲、线索列表都可以复用它。右键菜单也由调用方给项，
 * 树只负责定位、关闭与派发选择；菜单项遵循与顶栏相同的 `MenuItem` 约定。
 *
 * 展开状态由调用方持有：`expanded` + `onToggle`。节点渲染是递归的，
 * 每层缩进 12px，叶子与目录都用同一个按钮样式。
 */
export const Tree = defineTemplate<TreeProps>({ name: 'Tree' }, (props) => {
  const registered = useMenu(props.menuId ?? null)
  const [menu, setMenu] = useState<{
    at: TreeMenuPoint
    items: readonly MenuItem[]
  } | null>(null)

  useEffect(() => {
    if (!menu) return

    const closeOutside = (event: PointerEvent): void => {
      const target = event.target as Element | null
      // 点菜单里面的项不算"点外面"（否则 pointerdown 就把菜单卸了，click 到不了按钮）
      if (target?.closest?.('[data-slot="tree-menu"]')) return
      setMenu(null)
    }
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setMenu(null)
    }
    const closeOnBlur = (): void => {
      setMenu(null)
    }

    window.addEventListener('pointerdown', closeOutside)
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('blur', closeOnBlur)
    return () => {
      window.removeEventListener('pointerdown', closeOutside)
      window.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('blur', closeOnBlur)
    }
  }, [menu])

  /**
   * 右键时合并本地条目与注册表条目（同 id 本地覆盖注册表），有项才弹并阻止系统菜单。
   * 注册表给这个上下文菜单贡献的条目也遵循 MenuItem 的分组/优先级/快捷键约定。
   */
  const openMenu = (event: React.MouseEvent<HTMLElement>, node: TreeNode | null): void => {
    const merged = new Map<string, MenuItem>()
    for (const item of registered?.items ?? []) merged.set(item.id, item)
    for (const item of props.menuItems?.(node) ?? []) merged.set(item.id, item)
    const items = sortMenuItems([...merged.values()])
    if (items.length === 0) return

    event.preventDefault()
    event.stopPropagation()
    setMenu({ at: { x: event.clientX, y: event.clientY }, items })
  }

  const renderNodes = (nodes: readonly TreeNode[], depth: number): ReactNode =>
    nodes.map((node) => {
      const hasChildren = node.children !== undefined && node.children.length > 0
      const open = hasChildren && (props.expanded?.includes(node.id) ?? false)
      const active = props.selected === node.id

      return (
        <li key={node.id}>
          <div
            className={`hover:bg-accent hover:text-accent-foreground flex h-6 items-center gap-1 rounded-sm pr-2 ${
              active ? 'bg-accent text-accent-foreground' : ''
            }`}
            style={{ paddingLeft: depth * 12 }}
            data-node-id={node.id}
            onContextMenu={(event) => {
              openMenu(event, node)
            }}
          >
            {hasChildren ? (
              <button
                type="button"
                aria-label={open ? '收起' : '展开'}
                aria-expanded={open}
                className="text-muted-foreground hover:text-foreground flex size-4 shrink-0 items-center justify-center"
                onClick={() => {
                  props.onToggle?.(node.id)
                }}
              >
                <ChevronRight
                  className={`size-3.5 transition-transform ${open ? 'rotate-90' : ''}`}
                />
              </button>
            ) : (
              <span className="size-4 shrink-0" aria-hidden="true" />
            )}
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs"
              onClick={() => {
                props.onSelect?.(node.id)
              }}
              onDoubleClick={() => {
                props.onActivate?.(node.id)
              }}
            >
              {node.icon ? (
                <span className="text-muted-foreground flex shrink-0 items-center [&>svg]:size-3.5">
                  {node.icon}
                </span>
              ) : null}
              <span className="truncate">{node.label}</span>
              {node.hint ? (
                <span className="text-muted-foreground shrink-0 text-xs">{node.hint}</span>
              ) : null}
            </button>
          </div>
          {hasChildren && open ? (
            <ul className="m-0 list-none p-0">{renderNodes(node.children!, depth + 1)}</ul>
          ) : null}
        </li>
      )
    })

  return (
    <div
      className="h-full"
      data-slot="tree"
      data-menu-id={props.menuId}
      onContextMenu={(event) => {
        // 节点行自己处理并阻止冒泡；能到这里的是树里的空白处
        openMenu(event, null)
      }}
    >
      <ul className="m-0 list-none p-0">{renderNodes(props.items, 0)}</ul>
      {menu ? (
        <TreeMenu
          items={menu.items}
          at={menu.at}
          onClose={() => {
            setMenu(null)
          }}
        />
      ) : null}
    </div>
  )
})
