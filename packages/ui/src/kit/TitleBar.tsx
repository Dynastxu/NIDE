import { TITLE_BAR_INTERFACE, defineTemplate, type Slots } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'
import './TitleBar.css'

/**
 * 自绘标题栏的属性。
 *
 * 三个插槽都声明了但允许传 `null`——不是每个窗口都三段都用得上。
 */
export interface TitleBarProps {
  /** 左 / 中 / 右三段；不用的传 `null` */
  slots: Slots<'left' | 'center' | 'right'>
}

/**
 * 自绘标题栏：左 / 中 / 右三段插槽。
 *
 * `frame: false` 的窗口用它替代系统标题栏（ADR 0017）。整条是拖拽区，里面的按钮
 * 用 `.nide-titlebar__no-drag` 排除，否则点不动。
 */
export const TitleBar = defineTemplate<TitleBarProps, [typeof TITLE_BAR_INTERFACE]>(
  { name: 'TitleBar', implements: [TITLE_BAR_INTERFACE] },
  (props) => (
    <header className="nide-titlebar">
      <div className="nide-titlebar__left">{props.slots?.left}</div>
      <div className="nide-titlebar__center">{props.slots?.center}</div>
      <div className="nide-titlebar__right">{props.slots?.right}</div>
    </header>
  )
)

/** 标题文字属性。 */
export interface TitleBarLabelProps {
  /** 显示的文字（一般是应用名或当前文档名） */
  text: string
}

/**
 * 标题栏里的文字：终态模板，避免调用方往插槽里塞裸 `<span>`。
 */
export const TitleBarLabel = defineTemplate<TitleBarLabelProps>(
  { name: 'TitleBarLabel' },
  (props) => <span className="nide-titlebar__label">{props.text}</span>
)

/** 窗口按钮的属性。 */
export interface WindowControlsProps {
  /** 当前是否最大化（决定中间按钮的图标） */
  maximized?: boolean
  /** 最小化 */
  onMinimize: () => void
  /** 最大化 / 还原 */
  onToggleMaximize: () => void
  /** 关闭 */
  onClose: () => void
}

/**
 * 窗口按钮：最小化 / 最大化 / 关闭。
 *
 * 外观用 base 风格的 `cn-button`（ghost + icon-sm，ADR 0023 / 0026）；图标是手写 SVG
 * （10px 的坐标就是像素），因此按钮内的 `<span>` 不会被 `[&_svg]` 规则改尺寸。
 * 可读名称走词条（`ui.window.*`）。
 */
export const WindowControls = defineTemplate<WindowControlsProps>(
  { name: 'WindowControls' },
  (props) => {
    const t = useT()

    return (
      <div className="nide-titlebar__controls nide-titlebar__no-drag">
        <button
          type="button"
          aria-label={t('ui.window.minimize')}
          className="cn-button cn-button-variant-ghost cn-button-size-icon-sm flex items-center justify-center"
          onClick={props.onMinimize}
        >
          <span className="nide-icon nide-icon--minimize" />
        </button>
        <button
          type="button"
          aria-label={props.maximized ? t('ui.window.restore') : t('ui.window.maximize')}
          className="cn-button cn-button-variant-ghost cn-button-size-icon-sm flex items-center justify-center"
          onClick={props.onToggleMaximize}
        >
          <span
            className={
              props.maximized ? 'nide-icon nide-icon--restore' : 'nide-icon nide-icon--maximize'
            }
          />
        </button>
        <button
          type="button"
          aria-label={t('ui.window.close')}
          className="cn-button cn-button-variant-ghost cn-button-size-icon-sm hover:bg-destructive hover:text-white flex items-center justify-center"
          onClick={props.onClose}
        >
          <span className="nide-icon nide-icon--close" />
        </button>
      </div>
    )
  }
)
