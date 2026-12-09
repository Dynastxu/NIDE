import { Settings } from 'lucide-react'
import { windowControls } from '@nide/sdk'
import { defineTemplate } from '@nide/ui/templates'

/**
 * 标题栏上的"设置"按钮。
 *
 * 窗口包通过 `titleBarActions.register` 把它放进标题栏右侧（窗口按钮左边）；
 * 点击打开设置窗口，没有项目时 `projectPath` 为 `null`。图标来自 Lucide（ADR 0023）。
 */
export const SettingsAction = defineTemplate({ name: 'SettingsAction' }, () => (
  <button
    type="button"
    className="nide-titlebar__action nide-titlebar__no-drag"
    aria-label="设置"
    title="设置"
    onClick={() => {
      windowControls().openWindow({ id: 'window-settings', projectPath: null })
    }}
  >
    <Settings className="size-3" />
  </button>
))
