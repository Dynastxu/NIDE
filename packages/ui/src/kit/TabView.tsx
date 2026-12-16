import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { assertSlotContent, defineTemplate, type SlotContent } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'

/** 主视图里的一个标签页。 */
export interface TabItem {
  /** 稳定 id（选中 / 关闭都按它） */
  id: string
  /** 标签标题 */
  title: string
  /** 标签图标 */
  icon?: ReactNode
  /** 关闭按钮的图标；不传用默认的 × */
  closeIcon?: ReactNode
  /** 实际视图内容（模板，必填） */
  content: SlotContent
  /** 选中该标签时显示在标签栏右侧的自定义视图（可选，模板）——由选中视图提供 */
  right?: SlotContent
}

/** 标签页视图的属性。 */
export interface TabViewProps {
  /** 全部标签页（按显示顺序） */
  tabs: readonly TabItem[]
  /** 当前选中的标签 id；不传或找不到时取第一个 */
  activeId?: string | null
  /** 点一个标签时调用 */
  onSelect?: (id: string) => void
  /** 点关闭按钮时调用；不传则不显示关闭按钮 */
  onClose?: (id: string) => void
  /** 一个标签都没有时显示的内容（可选，模板） */
  empty?: SlotContent
}

/**
 * 标签页视图（主视图的通用外壳，ADR 0032）。
 *
 * 每个标签页由调用方给出：`icon`、`title`、`closeIcon`（有默认 ×）、`content`、
 * 可选的 `right`。标签栏右侧只显示**当前选中标签**的 `right`；内容区渲染所有标签的
 * `content`（非当前标签用 `hidden` 隐藏），切换标签时编辑器/组件状态不丢。
 *
 * 只负责外壳与切换交互；打开、保存、脏标记都在调用方。
 */
export const TabView = defineTemplate<TabViewProps>({ name: 'TabView' }, (props) => {
  const t = useT()
  const active = props.tabs.find((tab) => tab.id === props.activeId) ?? props.tabs[0]

  return (
    <div data-slot="tab-view" className="bg-background flex h-full min-h-0 min-w-0 flex-col">
      <div
        role="tablist"
        aria-label={t('ui.tab.tabs')}
        className="bg-muted border-border flex h-9 shrink-0 items-stretch border-b"
      >
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto">
          {props.tabs.map((tab) => {
            const selected = tab.id === active?.id
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={selected}
                tabIndex={0}
                data-slot="tab"
                data-tab-id={tab.id}
                className={`border-border group/tab flex max-w-60 shrink-0 cursor-default items-center gap-1.5 border-r px-3 text-xs select-none ${
                  selected
                    ? 'bg-background text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => {
                  props.onSelect?.(tab.id)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    props.onSelect?.(tab.id)
                  }
                }}
              >
                {tab.icon ? (
                  <span className="flex shrink-0 items-center [&>svg]:size-3.5">{tab.icon}</span>
                ) : null}
                <span className="truncate">{tab.title}</span>
                {props.onClose ? (
                  <button
                    type="button"
                    aria-label={t('ui.tab.close')}
                    title={t('ui.tab.close')}
                    data-slot="tab-close"
                    className="text-muted-foreground hover:bg-accent hover:text-accent-foreground ml-1 flex size-4 shrink-0 items-center justify-center rounded-sm"
                    onClick={(event) => {
                      event.stopPropagation()
                      props.onClose?.(tab.id)
                    }}
                  >
                    {tab.closeIcon ?? <X className="size-3" />}
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
        {active?.right ? (
          <div data-slot="tab-right" className="flex shrink-0 items-center gap-1 px-2">
            {assertSlotContent(active.right, 'TabView.tabs[].right')}
          </div>
        ) : null}
      </div>

      <div data-slot="tab-content" className="min-h-0 min-w-0 flex-1">
        {props.tabs.length === 0
          ? props.empty
            ? assertSlotContent(props.empty, 'TabView.empty')
            : null
          : props.tabs.map((tab) => (
              <div
                key={tab.id}
                role="tabpanel"
                data-slot="tab-panel"
                data-tab-id={tab.id}
                hidden={tab.id !== active?.id}
                className="h-full min-h-0 min-w-0"
              >
                {assertSlotContent(tab.content, 'TabView.tabs[].content')}
              </div>
            ))}
      </div>
    </div>
  )
})
