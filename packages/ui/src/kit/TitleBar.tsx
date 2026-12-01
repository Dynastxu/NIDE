import type { ReactElement } from 'react'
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
 * 窗口按钮图标。
 *
 * 用内联 SVG 而不是 `─ □ ✕` 这类字符：字形随系统字体、缩放、ClearType 变化，
 * 十有八九对不齐；SVG 的坐标就是像素。
 */
const ICON_PROPS = {
  width: 10,
  height: 10,
  viewBox: '0 0 10 10',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.2,
  'aria-hidden': true
} as const

/**
 * 最小化图标。
 *
 * @returns 一条横线
 */
function MinimizeIcon(): ReactElement {
  return (
    <svg {...ICON_PROPS}>
      <line x1="1.5" y1="5" x2="8.5" y2="5" />
    </svg>
  )
}

/**
 * 最大化图标。
 *
 * @returns 一个方框
 */
function MaximizeIcon(): ReactElement {
  return (
    <svg {...ICON_PROPS}>
      <rect x="1.5" y="1.5" width="7" height="7" />
    </svg>
  )
}

/**
 * 还原图标（两个错开的方框）。
 *
 * @returns 叠加的两个方框
 */
function RestoreIcon(): ReactElement {
  return (
    <svg {...ICON_PROPS}>
      <rect x="1.5" y="3.5" width="5" height="5" />
      <path d="M3.5 3.5v-2h5v5h-2" />
    </svg>
  )
}

/**
 * 关闭图标。
 *
 * @returns 一个叉
 */
function CloseIcon(): ReactElement {
  return (
    <svg {...ICON_PROPS}>
      <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
    </svg>
  )
}

/**
 * 窗口按钮：最小化 / 最大化 / 关闭。
 *
 * 纯展示 + 回调；怎么调 Electron 由调用方决定（`@nide/sdk` 的 `windowControls()`）。
 * 图标是内联 SVG，按钮本身用 `aria-label` 提供可读名称。
 */
export const WindowControls = defineTemplate<WindowControlsProps>(
  { name: 'WindowControls' },
  (props) => (
    <div className="nide-titlebar__controls nide-titlebar__no-drag">
      <button type="button" aria-label="最小化" onClick={props.onMinimize}>
        <MinimizeIcon />
      </button>
      <button
        type="button"
        aria-label={props.maximized ? '还原' : '最大化'}
        onClick={props.onToggleMaximize}
      >
        {props.maximized ? <RestoreIcon /> : <MaximizeIcon />}
      </button>
      <button type="button" className="is-close" aria-label="关闭" onClick={props.onClose}>
        <CloseIcon />
      </button>
    </div>
  )
)
