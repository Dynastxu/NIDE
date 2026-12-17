import { Minus, Settings, Square, X } from 'lucide-react'
import { windowControls } from '@nide/sdk'
import { menus } from '@nide/ui-contracts'

/**
 * 壳贡献的“窗口”菜单（ADR 0034）。
 *
 * 只放壳自己的动作：设置、最小化、最大化/还原、关闭；项目菜单由 `@nide/project` 贡献。
 * 顶栏菜单按 priority 排：项目 100 → 窗口 0。
 *
 * @returns 撤销函数（移除菜单贡献与快捷键）
 */
export function registerShellMenus(): () => void {
  return menus.register({
    id: 'window',
    title: (t) => t('menu.window.title'),
    priority: 0,
    items: [
      {
        id: 'window.settings',
        label: (t) => t('menu.window.settings'),
        group: 'app',
        priority: 40,
        icon: <Settings className="size-4" />,
        shortcut: 'Mod+,',
        action: () => {
          windowControls().openWindow({ id: 'window-settings', projectPath: null })
        }
      },
      {
        id: 'window.minimize',
        label: (t) => t('menu.window.minimize'),
        group: 'window',
        priority: 30,
        icon: <Minus className="size-4" />,
        action: () => {
          windowControls().minimize()
        }
      },
      {
        id: 'window.toggleMaximize',
        label: (t) => t('menu.window.toggleMaximize'),
        group: 'window',
        priority: 20,
        icon: <Square className="size-4" />,
        action: () => {
          windowControls().toggleMaximize()
        }
      },
      {
        id: 'window.close',
        label: (t) => t('menu.window.close'),
        group: 'window',
        priority: 10,
        icon: <X className="size-4" />,
        action: () => {
          windowControls().close()
        }
      }
    ]
  })
}
