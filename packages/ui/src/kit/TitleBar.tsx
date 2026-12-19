import { Menu, Settings } from 'lucide-react'
import {
  TITLE_BAR_INTERFACE,
  defineTemplate,
  type Slots,
  type TemplateComponent
} from '@nide/ui-contracts'
import { useT } from '@nide/i18n'
import { AppMenubar } from './AppMenubar.tsx'
import './TitleBar.css'

/**
 * 自绘标题栏的属性（ADR 0034 修订）。
 *
 * 标题栏自带最左的应用 icon 与最右的最小化 / 最大化 / 关闭按钮；窗口包 / 能力包只通过
 * 左 / 中 / 右三段插槽放其它内容（菜单、项目切换、标题等）。不用的插槽传 `null`。
 */
export interface TitleBarProps {
  /** 应用 icon 与窗口控制按钮之间的内容：左 / 中 / 右三段；不用的传 `null` */
  slots: Slots<'left' | 'center' | 'right'>
  /** 当前是否最大化（决定中间按钮是最大化还是还原） */
  maximized?: boolean
  /** 点击最小化 */
  onMinimize: () => void
  /** 点击最大化 / 还原 */
  onToggleMaximize: () => void
  /** 点击关闭 */
  onClose: () => void
}

/**
 * 可复用的自绘标题栏：应用 icon（最左）+ 三段插槽 + 窗口控制按钮（最右）。
 *
 * `frame: false` 的窗口用它替代系统标题栏（ADR 0017 / 0034）。整条是拖拽区，插槽里的
 * 按钮与窗口控制按钮用 `.nide-titlebar__no-drag` 排除，否则点不动。所有窗口共用这一层
 * 外框；菜单、项目切换、设置按钮等由窗口通过插槽注入（自定义标题栏菜单只在项目窗口）。
 */
export const TitleBar = defineTemplate<TitleBarProps, [typeof TITLE_BAR_INTERFACE]>(
  { name: 'TitleBar', implements: [TITLE_BAR_INTERFACE] },
  (props) => (
    <header className="nide-titlebar">
      <span className="nide-titlebar__app" data-slot="titlebar-app-icon" aria-hidden="true">
        <span className="nide-titlebar__app-mark">N</span>
      </span>
      <div className="nide-titlebar__left">{props.slots?.left}</div>
      <div className="nide-titlebar__center">{props.slots?.center}</div>
      <div className="nide-titlebar__right">{props.slots?.right}</div>
      <WindowControls
        maximized={props.maximized}
        onMinimize={props.onMinimize}
        onToggleMaximize={props.onToggleMaximize}
        onClose={props.onClose}
      />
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

/** 标题栏左侧菜单按钮的属性。 */
export interface TitleBarMenuButtonProps {
  /** 菜单视图是否展开 */
  open: boolean
  /** 点击切换菜单视图 / 普通视图 */
  onToggle: () => void
}

/**
 * 标题栏最左的"菜单"按钮：点击后左区域从项目视图切换成菜单栏（ADR 0034）。
 */
export const TitleBarMenuButton = defineTemplate<TitleBarMenuButtonProps>(
  { name: 'TitleBarMenuButton' },
  (props) => {
    const t = useT()
    const label = t('ui.titlebar.menu')
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={props.open}
        className="cn-button cn-button-variant-ghost cn-button-size-icon-sm nide-titlebar__no-drag flex shrink-0 items-center justify-center"
        onClick={props.onToggle}
      >
        <Menu className="size-4" />
      </button>
    )
  }
)

/** 标题栏默认设置按钮的属性。 */
export interface TitleBarSettingsButtonProps {
  /** 点击打开设置窗口 */
  onClick: () => void
}

/**
 * 标题栏右侧的默认设置按钮（每个窗口都有，位于窗口控制按钮左边）。
 */
export const TitleBarSettingsButton = defineTemplate<TitleBarSettingsButtonProps>(
  { name: 'TitleBarSettingsButton' },
  (props) => {
    const t = useT()
    const label = t('ui.window.settings')
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        className="cn-button cn-button-variant-ghost cn-button-size-icon-sm nide-titlebar__no-drag flex shrink-0 items-center justify-center"
        onClick={props.onClick}
      >
        <Settings className="size-3.5" />
      </button>
    )
  }
)

/** 标题栏左侧组合区的属性。 */
export interface TitleBarLeadingProps {
  /** 菜单视图是否展开 */
  menuOpen: boolean
  /** 点击菜单按钮 */
  onToggleMenu: () => void
  /** 菜单项执行完动作后收起菜单视图 */
  onMenuAction: () => void
  /** 菜单收起时显示的左区域贡献视图（按注册表优先级排好） */
  views: readonly TemplateComponent[]
}

/**
 * 标题栏左侧：菜单按钮 +（菜单视图 ? 菜单栏 : 各包贡献的左区域视图）。
 *
 * 壳只负责把注册表里的视图与开关状态传进来，具体布局与菜单栏属于默认 UI 实现。
 */
export const TitleBarLeading = defineTemplate<TitleBarLeadingProps>(
  { name: 'TitleBarLeading' },
  (props) => (
    <div className="nide-titlebar__leading nide-titlebar__no-drag">
      <TitleBarMenuButton open={props.menuOpen} onToggle={props.onToggleMenu} />
      {props.menuOpen ? (
        <AppMenubar onAction={props.onMenuAction} />
      ) : (
        <div className="nide-titlebar__views">
          {props.views.map((View, index) => (
            <View key={index} />
          ))}
        </div>
      )}
    </div>
  )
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
