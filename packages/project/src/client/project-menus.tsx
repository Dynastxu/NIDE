import { FolderOpen, FolderPlus } from 'lucide-react'
import { menus } from '@nide/ui-contracts'
import { pickAndRunProject } from './project-actions.ts'

/**
 * 注册项目包的顶栏菜单贡献（ADR 0034）。
 *
 * 只贡献“项目”菜单；顶部顺序由 priority 100 决定，位于窗口菜单左侧。
 * 菜单文案用 `(t) => t(...)` 延迟到渲染时翻译，动作里不依赖 React 上下文。
 *
 * @returns 撤销函数（移除菜单贡献与快捷键）
 */
export function registerProjectMenus(): () => void {
  return menus.register({
    id: 'project',
    title: (t) => t('menu.project.title'),
    priority: 100,
    items: [
      {
        id: 'project.open',
        label: (t) => t('menu.project.open'),
        group: 'project',
        priority: 20,
        icon: <FolderOpen className="size-4" />,
        shortcut: 'Mod+O',
        action: () => {
          void pickAndRunProject('open')
        }
      },
      {
        id: 'project.create',
        label: (t) => t('menu.project.create'),
        group: 'project',
        priority: 10,
        icon: <FolderPlus className="size-4" />,
        shortcut: 'Mod+Shift+N',
        action: () => {
          void pickAndRunProject('create')
        }
      }
    ]
  })
}
