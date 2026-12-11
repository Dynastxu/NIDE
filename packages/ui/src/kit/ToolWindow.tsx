import { MoreHorizontal, X } from 'lucide-react'
import { defineTemplate } from '@nide/ui-contracts'
import { TOOL_WINDOW_INTERFACE } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'

/** 工具窗标题（自定义左侧插槽）。 */
export interface ToolWindowTitleProps {
  /** 显示的文字（一般是当前视图名） */
  text: string
}

/**
 * 工具窗标题：终态模板，避免调用方往插槽里塞裸 `<span>`。
 *
 * 视觉上是一个可点区域（以后接视图切换菜单）；现在只负责显示。
 */
export const ToolWindowTitle = defineTemplate<ToolWindowTitleProps>(
  { name: 'ToolWindowTitle' },
  (props) => <span className="truncate text-xs font-medium">{props.text}</span>
)

/** 工具窗的属性。 */
export interface ToolWindowProps {
  /** 关闭按钮回调；不传就不渲染关闭按钮 */
  onClose?: () => void
  /** "更多"按钮回调；不传就不渲染 */
  onMore?: () => void
}

/**
 * 工具窗模板：标题栏 + 内容（ADR 0027）。
 *
 * 标题栏三段：`title`（自定义左侧）→ 模板管理的按钮区（更多 / 关闭）→ `actions`
 * （自定义右侧）；下面 `content` 是内容插槽。区域视图（中间主视图除外）都套这层。
 */
export const ToolWindow = defineTemplate<ToolWindowProps, [typeof TOOL_WINDOW_INTERFACE]>(
  { name: 'ToolWindow', implements: [TOOL_WINDOW_INTERFACE] },
  (props) => {
    const t = useT()

    return (
      <section data-slot="tool-window" className="bg-background flex h-full min-h-0 flex-col">
        <header className="border-border flex h-8 shrink-0 items-center gap-2 border-b px-2">
          <div className="min-w-0 flex-1">{props.slots?.title}</div>
          <div className="flex min-w-0 items-center gap-1">{props.slots?.actions}</div>
          {/* 由模板管理的按钮区：宽度固定，不随自定义插槽变化 */}
          <div className="flex shrink-0 items-center">
            {props.onMore ? (
              <button
                type="button"
                aria-label={t('ui.toolwindow.more')}
                title={t('ui.toolwindow.more')}
                className="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-6 items-center justify-center rounded-sm"
                onClick={props.onMore}
              >
                <MoreHorizontal className="size-3.5" />
              </button>
            ) : null}
            {props.onClose ? (
              <button
                type="button"
                aria-label={t('ui.toolwindow.close')}
                title={t('ui.toolwindow.close')}
                className="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-6 items-center justify-center rounded-sm"
                onClick={props.onClose}
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-auto">{props.slots?.content}</div>
      </section>
    )
  }
)
