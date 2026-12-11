import type { ReactNode } from 'react'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup
} from '@nide/ui/components/ui/resizable'
import { WORKBENCH_INTERFACE, defineTemplate } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'

/** 六个可显隐的工具区。 */
export type ZoneId =
  'leftTop' | 'leftBottom' | 'rightTop' | 'rightBottom' | 'bottomLeft' | 'bottomRight'

/** 全部区域（含不可隐藏的编辑器）。 */
export type WorkbenchZone = ZoneId | 'editor'

/** 侧边按钮条上的一个按钮。 */
export interface StripeButton {
  /** 对应的工具区 */
  zone: ZoneId
  /** 按钮属于哪一侧（视图只能从自己那一侧的按钮打开） */
  side: 'left' | 'right'
  /** 该按钮对应的视图 id（一个区可以有多个视图） */
  viewId: string
  /** 按钮在按钮条的哪一组：上 / 中 / 下（IDEA 的三段式） */
  anchor: 'top' | 'middle' | 'bottom'
  /** 可读名称（词条） */
  label: string
  /** 图标 */
  icon: ReactNode
  /** 该按钮对应的视图当前是否展示中 */
  active: boolean
}

/** 默认面板尺寸（百分比，交给 react-resizable-panels）。 */
const PANEL_DEFAULTS = {
  left: '20%',
  right: '22%',
  leftTop: '60%',
  rightTop: '60%',
  bottom: '28%',
  bottomLeft: '55%',
  min: '10%',
  minZone: '15%'
} as const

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
  /** 六个工具区是否展开 */
  zones: Readonly<Record<ZoneId, boolean>>
  /** 左右按钮条上的按钮 */
  stripeButtons: readonly StripeButton[]
  /** 点按钮：打开该区的某个视图（再点同一个则收起） */
  onOpen: (zone: ZoneId, viewId: string) => void
  /** 底部状态栏内容（通栏，在按钮条下方） */
  status?: ReactNode
}

/**
 * 工作台默认布局：IDEA 式七分区（照 `main` 分支的旧实现），面板用 shadcn Resizable。
 *
 * ```
 * ┌────┬─────────────┬──────────────┬─────────────┬────┐
 * │    │   左上       │              │   右上       │    │
 * │按钮├─────────────┤  中间主页     ├─────────────┤按钮│
 * │条  │   左下       │  editor      │   右下       │条  │
 * │    ├─────────────┴──────────────┴─────────────┤    │
 * │    │     底部左侧      │      底部右侧          │    │
 * ├────┴───────────────────┴───────────────────────┴────┤
 * │ 状态栏                                                │
 * └──────────────────────────────────────────────────────┘
 * ```
 *
 * 三条结构性规则：
 * 1. 两条按钮条是根部 flex-row 的第一个/最后一个子元素；中间列 = 上排 + 底栏；
 * 2. 底栏铺满两条按钮条之间（含左列/右列下方），所以左右列止于底栏顶边；
 * 3. 中间列内部是纵向面板组：上排（横向面板组）与底栏（横向面板组）。
 */
export const WorkbenchLayout = defineTemplate<WorkbenchLayoutProps, [typeof WORKBENCH_INTERFACE]>(
  { name: 'WorkbenchLayout', implements: [WORKBENCH_INTERFACE] },
  (props) => {
    const { zones } = props

    const leftOn = zones.leftTop || zones.leftBottom
    const rightOn = zones.rightTop || zones.rightBottom
    const bottomOn = zones.bottomLeft || zones.bottomRight
    const bothLeft = zones.leftTop && zones.leftBottom
    const bothRight = zones.rightTop && zones.rightBottom
    const bothBottom = zones.bottomLeft && zones.bottomRight

    return (
      <div className="bg-background text-foreground flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1">
          <Stripe side="left" buttons={props.stripeButtons} onOpen={props.onOpen} />

          {/* 中间列：上排 + 底栏（底栏横跨两条按钮条之间） */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
              <ResizablePanel minSize="20%" className="min-h-0">
                <ResizablePanelGroup orientation="horizontal" className="min-h-0">
                  {leftOn ? (
                    <>
                      <ResizablePanel
                        defaultSize={PANEL_DEFAULTS.left}
                        minSize={PANEL_DEFAULTS.min}
                        maxSize="40%"
                        className="min-w-0"
                      >
                        <ResizablePanelGroup orientation="vertical">
                          {zones.leftTop ? (
                            <ResizablePanel
                              defaultSize={bothLeft ? PANEL_DEFAULTS.leftTop : '100%'}
                              minSize={PANEL_DEFAULTS.minZone}
                              className="min-h-0 overflow-auto"
                            >
                              {props.slots?.leftTop}
                            </ResizablePanel>
                          ) : null}
                          {bothLeft ? <ResizableHandle withHandle /> : null}
                          {zones.leftBottom ? (
                            <ResizablePanel
                              minSize={PANEL_DEFAULTS.minZone}
                              className="min-h-0 overflow-auto"
                            >
                              {props.slots?.leftBottom}
                            </ResizablePanel>
                          ) : null}
                        </ResizablePanelGroup>
                      </ResizablePanel>
                      <ResizableHandle withHandle />
                    </>
                  ) : null}

                  <ResizablePanel minSize="25%" className="min-w-0">
                    <div className="h-full overflow-auto" aria-label="editor">
                      {props.slots?.editor}
                    </div>
                  </ResizablePanel>

                  {rightOn ? (
                    <>
                      <ResizableHandle withHandle />
                      <ResizablePanel
                        defaultSize={PANEL_DEFAULTS.right}
                        minSize={PANEL_DEFAULTS.min}
                        maxSize="40%"
                        className="min-w-0"
                      >
                        <ResizablePanelGroup orientation="vertical">
                          {zones.rightTop ? (
                            <ResizablePanel
                              defaultSize={bothRight ? PANEL_DEFAULTS.rightTop : '100%'}
                              minSize={PANEL_DEFAULTS.minZone}
                              className="min-h-0 overflow-auto"
                            >
                              {props.slots?.rightTop}
                            </ResizablePanel>
                          ) : null}
                          {bothRight ? <ResizableHandle withHandle /> : null}
                          {zones.rightBottom ? (
                            <ResizablePanel
                              minSize={PANEL_DEFAULTS.minZone}
                              className="min-h-0 overflow-auto"
                            >
                              {props.slots?.rightBottom}
                            </ResizablePanel>
                          ) : null}
                        </ResizablePanelGroup>
                      </ResizablePanel>
                    </>
                  ) : null}
                </ResizablePanelGroup>
              </ResizablePanel>

              {bottomOn ? <ResizableHandle withHandle /> : null}
              {bottomOn ? (
                <ResizablePanel
                  defaultSize={PANEL_DEFAULTS.bottom}
                  minSize={PANEL_DEFAULTS.min}
                  className="min-h-0"
                >
                  <ResizablePanelGroup orientation="horizontal">
                    {zones.bottomLeft ? (
                      <ResizablePanel
                        defaultSize={bothBottom ? PANEL_DEFAULTS.bottomLeft : '100%'}
                        minSize={PANEL_DEFAULTS.minZone}
                        className="min-h-0 overflow-auto"
                      >
                        {props.slots?.bottomLeft}
                      </ResizablePanel>
                    ) : null}
                    {bothBottom ? <ResizableHandle withHandle /> : null}
                    {zones.bottomRight ? (
                      <ResizablePanel
                        minSize={PANEL_DEFAULTS.minZone}
                        className="min-h-0 overflow-auto"
                      >
                        {props.slots?.bottomRight}
                      </ResizablePanel>
                    ) : null}
                  </ResizablePanelGroup>
                </ResizablePanel>
              ) : null}
            </ResizablePanelGroup>
          </div>

          <Stripe side="right" buttons={props.stripeButtons} onOpen={props.onOpen} />
        </div>

        <footer
          className="bg-muted text-muted-foreground flex h-7 shrink-0 items-center px-3 text-xs"
          aria-label="status"
        >
          {props.status}
        </footer>
      </div>
    )
  }
)

/** 侧边按钮条：上 / 中 / 下三组按钮，组间有分割线，最后一组被推到条底部。 */
function Stripe(props: {
  side: 'left' | 'right'
  buttons: readonly StripeButton[]
  onOpen: (zone: ZoneId, viewId: string) => void
}): React.ReactElement {
  const group = (anchor: StripeButton['anchor']): ReactNode => (
    <div className="flex w-full flex-col items-center gap-1" data-anchor={anchor}>
      {props.buttons
        .filter((button) => button.side === props.side && button.anchor === anchor)
        .map((button) => (
          <button
            key={`${button.zone}:${button.viewId}`}
            type="button"
            title={button.label}
            aria-label={button.label}
            aria-pressed={button.active}
            className={`cn-button ${
              button.active ? 'cn-button-variant-secondary' : 'cn-button-variant-ghost'
            } cn-button-size-icon-sm flex items-center justify-center`}
            onClick={() => {
              props.onOpen(button.zone, button.viewId)
            }}
          >
            {button.icon}
          </button>
        ))}
    </div>
  )

  const divider = (): ReactNode => (
    <div
      aria-hidden="true"
      className="bg-border my-1 h-px w-5 shrink-0"
      data-slot="stripe-divider"
    />
  )

  return (
    <aside
      data-slot="workbench-stripe"
      data-side={props.side}
      className={`bg-sidebar flex w-10 shrink-0 flex-col items-center py-1 ${
        props.side === 'left' ? 'border-r border-border' : 'border-l border-border'
      }`}
    >
      {group('top')}
      {divider()}
      {group('middle')}
      {/* 剩余空间把最后一组推到按钮条底部；底栏这组不画分割线 */}
      <div className="min-h-0 flex-1" />
      {group('bottom')}
    </aside>
  )
}
