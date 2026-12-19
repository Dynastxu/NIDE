import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { bootInfo, windowControls, type BootInfo } from '@nide/sdk'
import { I18nProvider, createI18n } from '@nide/i18n'
import { locale as enLocale, messages as enMessages } from '@nide/i18n-en-us'
import { locale as zhLocale, messages as zhMessages } from '@nide/i18n-zh-cn'
import { TitleBar, TitleBarLabel, TitleBarLeading, TitleBarSettingsButton } from '@nide/ui'
import {
  shortcutRegistry,
  useTitleBarActions,
  useTitleBarViews,
  useWindowView,
  windowViews
} from '@nide/ui-contracts'
import { BUILTIN_WINDOW_VIEWS } from './roster.ts'
import { registerShellMenus } from './shell-menus.tsx'
import './styles/app.css'

/**
 * 渲染进程的引导壳。
 *
 * 它**不选窗口**，也不认识任何具体窗口 id：
 * - 窗口 id 由 `windows-launcher` 的计划决定，经 main → `--nide-window=` → preload 传下来；
 * - 界面组件从视图注册表取；内置窗口由花名册在启动时预填，第三方窗口运行时注册。
 *
 * 壳只负责：预填内置视图、画标题栏、把窗口内容放进去、把壳级的失败显示出来。
 */

// 内置窗口：花名册是生成物，这里只负责"预填"
for (const [windowId, view] of Object.entries(BUILTIN_WINDOW_VIEWS)) {
  windowViews.register(windowId, view)
}

// 壳自己的窗口菜单；项目菜单由 @nide/project 的 client 模块贡献。
registerShellMenus()

/**
 * 壳级失败提示：注册表里没有这扇窗的界面，或启动信息没注入。
 *
 * 它不是某个窗口的界面，所以不复用 `window-error` 的组件——那会把"壳的问题"和
 * "窗口的问题"混在一起。
 *
 * @param props - 缺失的窗口 id 与原因
 * @returns 提示界面
 */
function ShellFailure(props: { missing?: string; reason?: string | null }): React.ReactElement {
  return (
    <main className="nide-error">
      <h1>界面不可用</h1>
      <p className="nide-error__detail">
        {props.missing ? (
          <>
            没有窗口 <code>{props.missing}</code> 的界面。
          </>
        ) : (
          '启动信息没有注入（preload 未生效）。'
        )}
      </p>
      {props.reason ? <pre className="nide-error__reason">{props.reason}</pre> : null}
    </main>
  )
}

/**
 * 应用外框：可复用的自绘标题栏（应用 icon + 三段插槽 + 窗口控制）+ 窗口内容。
 *
 * 自定义标题栏菜单（菜单按钮 / 菜单视图、项目切换、右侧设置按钮与标题栏视图贡献）
 * **只在项目窗口（`window-workbench`）显示**；欢迎 / 设置 / 错误窗口只有应用 icon、
 * 中间的应用名与最右的三个窗口控制按钮。
 *
 * @param props - 窗口内容
 * @returns 外框
 */
function AppFrame(props: { children: React.ReactNode }): React.ReactElement {
  const [maximized, setMaximized] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isProjectWindow] = useState(() => bootInfo()?.window === 'window-workbench')
  const actions = useTitleBarActions()
  const leftViews = useTitleBarViews('left')
  const centerViews = useTitleBarViews('center')
  const rightViews = useTitleBarViews('right')

  useEffect(() => {
    const controls = windowControls()
    return controls.onStateChange((state) => {
      setMaximized(state.maximized)
    })
  }, [])

  // 快捷键监听：每个窗口的渲染进程各装一个，只处理本窗口的注册表（按窗口隔离）。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      shortcutRegistry.handleKeyDown(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  // 菜单视图是临时状态：按 Esc、点击菜单视图之外（不含打开的下拉）、窗口失焦都收起，
  // 回到原来的项目下拉（参考 WebStorm）。菜单下拉自己会先消费 Esc，不会到这里。
  useEffect(() => {
    if (!isProjectWindow || !menuOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    const onBlur = (): void => {
      setMenuOpen(false)
    }
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (
        target instanceof Element &&
        target.closest('.nide-titlebar__left, [data-slot="menubar-content"], [role="menu"]')
      ) {
        return
      }
      setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', onBlur)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [isProjectWindow, menuOpen])

  const controls = windowControls()

  const center =
    isProjectWindow && centerViews.length > 0 ? (
      centerViews.map((View, index) => <View key={`center-${index}`} />)
    ) : (
      <TitleBarLabel text="NIDE" />
    )

  const right = isProjectWindow
    ? [
        // 其他包贡献的右侧视图（按 priority 排，大的靠左）
        ...rightViews.map((View, index) => <View key={`right-${index}`} />),
        // 窗口包注册的动作（可选），排在默认设置按钮左边
        ...actions.map((Action, index) => <Action key={`action-${index}`} />),
        <TitleBarSettingsButton
          key="settings"
          onClick={() => {
            controls.openWindow({ id: 'window-settings', projectPath: null })
          }}
        />
      ]
    : actions.map((Action, index) => <Action key={`action-${index}`} />)

  return (
    <div className="nide-app">
      <TitleBar
        maximized={maximized}
        onMinimize={() => {
          controls.minimize()
        }}
        onToggleMaximize={() => {
          controls.toggleMaximize()
        }}
        onClose={() => {
          controls.close()
        }}
        slots={{
          left: isProjectWindow ? (
            <TitleBarLeading
              menuOpen={menuOpen}
              onToggleMenu={() => {
                setMenuOpen((current) => !current)
              }}
              onMenuAction={() => {
                setMenuOpen(false)
              }}
              views={leftViews}
            />
          ) : null,
          center,
          right
        }}
      />
      <div className="nide-app__content">{props.children}</div>
    </div>
  )
}

/**
 * 按启动信息查注册表。
 *
 * @param boot - preload 注入的启动信息
 * @returns 该窗口的界面
 */
function WindowHost({ boot }: { boot: BootInfo }): React.ReactElement {
  const view = useWindowView(boot.window)

  if (!boot.window) {
    return <ShellFailure reason="启动信息缺少窗口 id（建窗时没带 --nide-window=）" />
  }
  if (!view) return <ShellFailure missing={boot.window} reason={boot.reason} />
  return <>{view({ reason: boot.reason ?? null })}</>
}

const container = document.getElementById('root')
if (!container) throw new Error('渲染入口缺少 #root')

const boot = window.__NIDE_BOOT__

// 词条：默认 zh-CN，英文作为第二份；缺 key 回落到 zh-CN，再回落到 key 本身
const i18n = createI18n({ locale: boot?.locale ?? 'zh-CN', fallback: 'zh-CN' })
i18n.register(zhLocale, zhMessages)
i18n.register(enLocale, enMessages)
createRoot(container).render(
  <React.StrictMode>
    <I18nProvider i18n={i18n}>
      <AppFrame>
        {boot ? (
          <WindowHost boot={boot} />
        ) : (
          <ShellFailure reason="启动信息没有注入（preload 未生效）" />
        )}
      </AppFrame>
    </I18nProvider>
  </React.StrictMode>
)
