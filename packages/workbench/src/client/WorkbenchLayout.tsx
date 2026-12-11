import { WORKBENCH_INTERFACE, defineTemplate } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'

/** 六个可显隐的工具区。 */
export type ZoneId =
  'leftTop' | 'leftBottom' | 'rightTop' | 'rightBottom' | 'bottomLeft' | 'bottomRight'

/** 全部区域（含不可隐藏的编辑器）。 */
export type WorkbenchZone = ZoneId | 'editor'

/** 可拖拽的尺寸。 */
export type SizeKey =
  | 'leftWidth'
  | 'rightWidth'
  | 'bottomHeight'
  | 'leftTopHeight'
  | 'rightTopHeight'
  | 'bottomLeftWidth'

/** 尺寸默认值（px）。 */
export const SIZE_DEFAULTS: Readonly<Record<SizeKey, number>> = {
  leftWidth: 260,
  rightWidth: 280,
  bottomHeight: 180,
  leftTopHeight: 260,
  rightTopHeight: 260,
  bottomLeftWidth: 320
}

/** 尺寸上下限（px）。 */
export const SIZE_LIMITS: Readonly<Record<SizeKey, readonly [number, number]>> = {
  leftWidth: [180, 640],
  rightWidth: [180, 640],
  bottomHeight: [80, 600],
  leftTopHeight: [80, 800],
  rightTopHeight: [80, 800],
  bottomLeftWidth: [160, 900]
}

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
  icon: React.ReactNode
  /** 该区当前是否展开 */
  active: boolean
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
  /** 六个工具区是否展开 */
  zones: Readonly<Record<ZoneId, boolean>>
  /** 当前尺寸（px） */
  sizes: Readonly<Record<SizeKey, number>>
  /** 左右按钮条上的按钮 */
  stripeButtons: readonly StripeButton[]
  /** 底部状态栏内容（通栏，在按钮条下方） */
  status?: React.ReactNode
  /** 点按钮：打开该区的某个视图（再点同一个则收起） */
  onOpen: (zone: ZoneId, viewId: string) => void
  /** 拖分隔条：按 key 增减尺寸 */
  onResize: (key: SizeKey, delta: number) => void
  /** 双击分隔条：恢复默认尺寸 */
  onResetSize: (key: SizeKey) => void
}

/**
 * 工作台默认布局：IDEA 式七分区（照 `main` 分支的旧实现）。
 *
 * ```
 * ┌────┬─────────────┬──────────────┬─────────────┬────┐
 * │    │   左上       │              │   右上       │    │
 * │按钮├─────────────┤  中间主页     ├─────────────┤按钮│
 * │条  │   左下       │  editor      │   右下       │条  │
 * │    ├─────────────┴──────────────┴─────────────┤    │
 * │    │     底部左侧      │      底部右侧          │    │
 * └────┴───────────────────┴───────────────────────┴────┘
 * ```
 *
 * 三条结构性规则（旧实现注释里的，照抄）：
 * 1. 两条按钮条是根部 flex-row 的第一个/最后一个子元素，**贯穿整个窗口高度**；
 *    底栏不能横跨整窗，否则会把按钮条截断。
 * 2. 底栏铺满两条按钮条之间的整个宽度：它和上部行同在中间那一列。
 * 3. 左右两列是「上部行」的子元素，高度止于底栏顶边，底栏一开一关它们跟着伸缩。
 */
export const WorkbenchLayout = defineTemplate<WorkbenchLayoutProps, [typeof WORKBENCH_INTERFACE]>(
  { name: 'WorkbenchLayout', implements: [WORKBENCH_INTERFACE] },
  (props) => {
    const { zones, sizes } = props

    const leftOn = zones.leftTop || zones.leftBottom
    const rightOn = zones.rightTop || zones.rightBottom
    const bottomOn = zones.bottomLeft || zones.bottomRight

    return (
      <div className="bg-background text-foreground flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1">
          <Stripe side="left" buttons={props.stripeButtons} onOpen={props.onOpen} />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {/* 上部行：左列 / 中间主页 / 右列 */}
            <div className="flex min-h-0 flex-1">
              {leftOn ? (
                <>
                  <div
                    className="flex min-h-0 shrink-0 flex-col"
                    style={{ width: sizes.leftWidth }}
                    data-slot="workbench-left"
                  >
                    <ToolColumn
                      side="left"
                      zones={zones}
                      sizes={sizes}
                      slots={props.slots ?? {}}
                      onResize={props.onResize}
                      onResetSize={props.onResetSize}
                    />
                  </div>
                  <Resizer
                    axis="x"
                    onDelta={(delta) => {
                      props.onResize('leftWidth', delta)
                    }}
                    onReset={() => {
                      props.onResetSize('leftWidth')
                    }}
                  />
                </>
              ) : null}

              <div className="min-h-0 min-w-0 flex-1" aria-label="editor">
                {props.slots?.editor}
              </div>

              {rightOn ? (
                <>
                  <Resizer
                    axis="x"
                    onDelta={(delta) => {
                      props.onResize('rightWidth', -delta)
                    }}
                    onReset={() => {
                      props.onResetSize('rightWidth')
                    }}
                  />
                  <div
                    className="flex min-h-0 shrink-0 flex-col"
                    style={{ width: sizes.rightWidth }}
                    data-slot="workbench-right"
                  >
                    <ToolColumn
                      side="right"
                      zones={zones}
                      sizes={sizes}
                      slots={props.slots ?? {}}
                      onResize={props.onResize}
                      onResetSize={props.onResetSize}
                    />
                  </div>
                </>
              ) : null}
            </div>

            {/* 底栏：只在两条按钮条之间 */}
            {bottomOn ? (
              <>
                <Resizer
                  axis="y"
                  onDelta={(delta) => {
                    props.onResize('bottomHeight', -delta)
                  }}
                  onReset={() => {
                    props.onResetSize('bottomHeight')
                  }}
                />
                <div
                  className="flex min-h-0 w-full shrink-0"
                  style={{ height: sizes.bottomHeight }}
                  data-slot="workbench-bottom"
                >
                  {zones.bottomLeft ? (
                    <>
                      <div
                        className={
                          zones.bottomRight ? 'min-h-0 shrink-0' : 'min-h-0 min-w-0 flex-1'
                        }
                        style={
                          zones.bottomRight
                            ? { width: sizes.bottomLeftWidth, maxWidth: '80%' }
                            : undefined
                        }
                        aria-label="bottomLeft"
                      >
                        {props.slots?.bottomLeft}
                      </div>
                      {zones.bottomRight ? (
                        <Resizer
                          axis="x"
                          onDelta={(delta) => {
                            props.onResize('bottomLeftWidth', delta)
                          }}
                          onReset={() => {
                            props.onResetSize('bottomLeftWidth')
                          }}
                        />
                      ) : null}
                    </>
                  ) : null}
                  {zones.bottomRight ? (
                    <div className="min-h-0 min-w-0 flex-1" aria-label="bottomRight">
                      {props.slots?.bottomRight}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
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

/** 左右列内部的上下切分。 */
function ToolColumn(props: {
  side: 'left' | 'right'
  zones: Readonly<Record<ZoneId, boolean>>
  sizes: Readonly<Record<SizeKey, number>>
  slots: Readonly<Partial<Record<ZoneId, React.ReactNode>>>
  onResize: (key: SizeKey, delta: number) => void
  onResetSize: (key: SizeKey) => void
}): React.ReactElement | null {
  const topId: ZoneId = props.side === 'left' ? 'leftTop' : 'rightTop'
  const bottomId: ZoneId = props.side === 'left' ? 'leftBottom' : 'rightBottom'
  const heightKey: SizeKey = props.side === 'left' ? 'leftTopHeight' : 'rightTopHeight'
  const topOn = props.zones[topId]
  const bottomOn = props.zones[bottomId]

  // 只有一块可见时占满整列，且不留分隔条：否则用户能把唯一可见的那块拖到 0 高
  if (topOn && !bottomOn)
    return <section className="min-h-0 flex-1 overflow-auto">{props.slots[topId]}</section>
  if (!topOn && bottomOn)
    return <section className="min-h-0 flex-1 overflow-auto">{props.slots[bottomId]}</section>
  if (!topOn && !bottomOn) return null

  return (
    <>
      <section
        className="min-h-0 shrink-0 overflow-auto"
        style={{ height: props.sizes[heightKey], maxHeight: '70%' }}
      >
        {props.slots[topId]}
      </section>
      <Resizer
        axis="y"
        onDelta={(delta) => {
          props.onResize(heightKey, delta)
        }}
        onReset={() => {
          props.onResetSize(heightKey)
        }}
      />
      <section className="min-h-0 flex-1 overflow-auto">{props.slots[bottomId]}</section>
    </>
  )
}

/** 侧边按钮条：上 / 中 / 下三组按钮，中间的分割线把上下组分开。 */
function Stripe(props: {
  side: 'left' | 'right'
  buttons: readonly StripeButton[]
  onOpen: (zone: ZoneId, viewId: string) => void
}): React.ReactElement {
  const group = (anchor: StripeButton['anchor']): React.ReactNode => (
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
            className="cn-button cn-button-variant-ghost cn-button-size-icon-sm flex items-center justify-center"
            onClick={() => {
              props.onOpen(button.zone, button.viewId)
            }}
          >
            {button.icon}
          </button>
        ))}
    </div>
  )

  const divider = (): React.ReactNode => (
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

/** 可拖拽分隔条（1px 视觉，::after 撑到 12px 的抓取范围）。 */
function Resizer(props: {
  axis: 'x' | 'y'
  onDelta: (delta: number) => void
  onReset?: () => void
}): React.ReactElement {
  let last = 0

  const hitArea =
    props.axis === 'x'
      ? "after:absolute after:inset-y-0 after:-left-1.5 after:w-3 after:content-['']"
      : "after:absolute after:inset-x-0 after:-top-1.5 after:h-3 after:content-['']"

  return (
    <div
      role="separator"
      aria-orientation={props.axis === 'x' ? 'vertical' : 'horizontal'}
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        last = props.axis === 'x' ? event.clientX : event.clientY
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const current = props.axis === 'x' ? event.clientX : event.clientY
        const delta = current - last
        if (delta === 0) return
        last = current
        props.onDelta(delta)
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId)
        }
      }}
      onDoubleClick={props.onReset}
      className={`bg-border hover:bg-accent relative z-20 shrink-0 touch-none select-none ${
        props.axis === 'x' ? 'w-px cursor-col-resize' : 'h-px cursor-row-resize'
      } ${hitArea}`}
    />
  )
}
