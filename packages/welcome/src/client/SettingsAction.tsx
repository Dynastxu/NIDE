import { Settings } from 'lucide-react'
import { windowControls } from '@nide/sdk'
import { defineTemplate } from '@nide/ui-contracts'

/**
 * 标题栏上的"设置"按钮。
 *
 * 外观用 base 风格的 `cn-button`（ghost + icon-xs，ADR 0023 / 0026）；图标来自 Lucide。
 * 窗口包通过 `titleBarActions.register` 把它放进标题栏右侧（窗口按钮左边）；
 * 点击打开设置窗口，没有项目时 `projectPath` 为 `null`。
 */
export const SettingsAction = defineTemplate({ name: 'SettingsAction' }, () => (
  <button
    type="button"
    className="cn-button cn-button-variant-ghost cn-button-size-icon-sm nide-titlebar__no-drag flex items-center justify-center"
    aria-label="设置"
    title="设置"
    onClick={() => {
      windowControls().openWindow({ id: 'window-settings', projectPath: null })
    }}
  >
    <Settings className="size-3" />
  </button>
))
