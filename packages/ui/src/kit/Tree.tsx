import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { defineTemplate } from '@nide/ui-contracts'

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
}

/**
 * 树状结构视图（可复用，ADR 0027）。
 *
 * 只负责展示与交互（展开/选中都通过 props 受控），数据与业务在调用方；
 * 因此项目文件树、大纲、线索列表都可以复用它。
 *
 * 展开状态由调用方持有：`expanded` + `onToggle`。节点渲染是递归的，
 * 每层缩进 12px，叶子与目录都用同一个按钮样式。
 */
export const Tree = defineTemplate<TreeProps>({ name: 'Tree' }, (props) => {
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
    <ul className="m-0 list-none p-0" data-slot="tree">
      {renderNodes(props.items, 0)}
    </ul>
  )
})
