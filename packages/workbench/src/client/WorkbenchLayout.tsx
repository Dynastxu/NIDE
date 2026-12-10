import type { ReactNode } from 'react'
import { WORKBENCH_INTERFACE, defineTemplate } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'

/** 可切换的工具窗 id（七视图里除编辑器与状态栏之外的那些）。 */
export type WorkbenchToolId = 'explorer' | 'git' | 'outline' | 'clues' | 'search'

/** 一条工具窗按钮的配置。 */
export interface WorkbenchTool {
  /** 区域 id */
  id: WorkbenchToolId
  /** 放在哪一侧（`search` 例外：它展开成底部面板，但按钮在左栏） */
  side: 'left' | 'right'
  /** 可读名称（词条） */
  label: string
  /** 图标 */
  icon: ReactNode
  /** 当前是否展开 */
  visible: boolean
}

/** 七视图占位内容的属性。 */
export interface PanePlaceholderProps {
  /** 区域名，显示在占位里 */
  title: string
}

/**
 * 某个区域的占位。
 *
 * 七视图的内容由其他能力包贡献；没有贡献时显示"等待内容"，而不是空白——
 * 空白会让人以为界面挂了。
 */
export const PanePlaceholder = defineTemplate<PanePlaceholderProps>(
  { name: 'PanePlaceholder' },
  (props) => {
    const t = useT()

    return (
      <div className="text-muted-foreground flex h-full items-center justify-center p-3 text-sm">
        {props.title} · {t('ui.waiting')}
      </div>
    )
  }
)

/** 状态栏文字的属性。 */
export interface StatusLabelProps {
  /** 显示的文字 */
  text: string
}

/**
 * 状态栏里的一行文字（终态模板）。
 *
 * 插槽只收模板，所以状态栏内容不能直接放 `<span>`。
 */
export const StatusLabel = defineTemplate<StatusLabelProps>({ name: 'StatusLabel' }, (props) => (
  <span>{props.text}</span>
))

/** 工作台布局的属性。 */
export interface WorkbenchLayoutProps {
  /** 工具窗按钮（左右两条按钮栏） */
  toolWindows: readonly WorkbenchTool[]
  /** 点按钮时切换对应工具窗 */
  onToggle: (id: WorkbenchToolId) => void
}

/**
 * 工作台默认布局：IDEA 式的工具窗。
 *
 * ```
 * ┌──┬────────────┬──────────────┬────────────┬──┐
 * │L │ explorer   │              │  outline   │R │
 * │  │            │   editor     │            │  │
 * │  ├────────────┤              ├────────────┤  │
 * │  │ git        │              │  clues     │  │
 * │  ├────────────┴──────────────┴────────────┤  │
 * │  │ search（按需展开）                       │  │
 * ├──┴────────────────────────────────────────┴──┤
 * │ status                                       │
 * └──────────────────────────────────────────────┘
 * ```
 *
 * 两侧的按钮栏常驻；面板展开与否是窗口状态（`WorkbenchView` 持有），布局只负责摆放。
 */
export const WorkbenchLayout = defineTemplate<WorkbenchLayoutProps, [typeof WORKBENCH_INTERFACE]>(
  { name: 'WorkbenchLayout', implements: [WORKBENCH_INTERFACE] },
  (props) => {
    const left = props.toolWindows.filter((tool) => tool.side === 'left')
    const right = props.toolWindows.filter((tool) => tool.side === 'right')
    const showLeft = left.some((tool) => tool.visible)
    const showRight = right.some((tool) => tool.visible)
    const showBottom = props.toolWindows.some((tool) => tool.id === 'search' && tool.visible)

    const stripe = (tools: readonly WorkbenchTool[], side: 'left' | 'right'): ReactNode => (
      <div
        className={`bg-sidebar flex w-10 shrink-0 flex-col items-center gap-1 py-1 ${
          side === 'left' ? 'border-r border-border' : 'border-l border-border'
        }`}
        data-slot="workbench-stripe"
        data-side={side}
      >
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            title={tool.label}
            aria-label={tool.label}
            aria-pressed={tool.visible}
            className="cn-button cn-button-variant-ghost cn-button-size-icon-sm flex items-center justify-center"
            onClick={() => {
              props.onToggle(tool.id)
            }}
          >
            {tool.icon}
          </button>
        ))}
      </div>
    )

    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex min-h-0 flex-1">
          {stripe(left, 'left')}

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1">
              <div
                className={`min-h-0 w-[260px] shrink-0 flex-col border-r border-border ${
                  showLeft ? 'flex' : 'hidden'
                }`}
                data-slot="workbench-left"
              >
                <section
                  className={`min-h-0 flex-1 overflow-auto ${left.find((tool) => tool.id === 'explorer')?.visible ? '' : 'hidden'}`}
                  aria-label="explorer"
                >
                  {props.slots?.explorer}
                </section>
                <section
                  className={`min-h-0 flex-1 overflow-auto border-t border-border ${left.find((tool) => tool.id === 'git')?.visible ? '' : 'hidden'}`}
                  aria-label="git"
                >
                  {props.slots?.git}
                </section>
              </div>

              <section
                className="bg-background min-h-0 min-w-0 flex-1 overflow-auto"
                aria-label="editor"
              >
                {props.slots?.editor}
              </section>

              <div
                className={`min-h-0 w-[280px] shrink-0 flex-col border-l border-border ${
                  showRight ? 'flex' : 'hidden'
                }`}
                data-slot="workbench-right"
              >
                <section
                  className={`min-h-0 flex-1 overflow-auto ${right.find((tool) => tool.id === 'outline')?.visible ? '' : 'hidden'}`}
                  aria-label="outline"
                >
                  {props.slots?.outline}
                </section>
                <section
                  className={`min-h-0 flex-1 overflow-auto border-t border-border ${right.find((tool) => tool.id === 'clues')?.visible ? '' : 'hidden'}`}
                  aria-label="clues"
                >
                  {props.slots?.clues}
                </section>
              </div>
            </div>

            <section
              className={`min-h-0 h-[180px] shrink-0 overflow-auto border-t border-border ${
                showBottom ? '' : 'hidden'
              }`}
              aria-label="search"
            >
              {props.slots?.search}
            </section>
          </div>

          {stripe(right, 'right')}
        </div>

        <footer
          className="bg-muted text-muted-foreground flex h-7 shrink-0 items-center px-3 text-xs"
          aria-label="status"
        >
          {props.slots?.status}
        </footer>
      </div>
    )
  }
)
