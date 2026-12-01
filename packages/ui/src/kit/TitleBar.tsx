import { defineTemplate, type Slots } from '../templates/index.ts'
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
export const TitleBar = defineTemplate<TitleBarProps, 'left' | 'center' | 'right'>(
  { name: 'TitleBar', slots: ['left', 'center', 'right'] },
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
 * 纯展示 + 回调；怎么调 Electron 由调用方决定（`@nide/sdk` 的 `windowControls()`）。
 */
export const WindowControls = defineTemplate<WindowControlsProps>(
  { name: 'WindowControls' },
  (props) => (
    <div className="nide-titlebar__controls nide-titlebar__no-drag">
      <button type="button" aria-label="最小化" onClick={props.onMinimize}>
        ─
      </button>
      <button
        type="button"
        aria-label={props.maximized ? '还原' : '最大化'}
        onClick={props.onToggleMaximize}
      >
        {props.maximized ? '❐' : '□'}
      </button>
      <button type="button" className="is-close" aria-label="关闭" onClick={props.onClose}>
        ✕
      </button>
    </div>
  )
)
