import hostPlugin from '@nide/host/host'
import logPlugin from '@nide/log/host'
import editorPlugin from '@nide/editor/host'
import projectPlugin from '@nide/project/host'
import windowSettingsPlugin from '@nide/settings/host'
import windowWelcomePlugin from '@nide/welcome/host'
import windowsPlugin from '@nide/windows/host'
import workbenchPlugin from '@nide/workbench/host'

/**
 * 内置能力的宿主入口清单（ADR 0014）。
 *
 * M0 先手写；生成器 `gen:host-rows` 落地后由各包的 `package.json` 的 `nide.host` 生成，
 * 这份数组会被替换掉。
 */
export interface HostRow {
  /** 行 id，日志与排障用 */
  id: string
  /** 插件对象（形状由 Cordis 的 `Plugin` 约束，这里用 `unknown` 避免逐个泛型） */
  plugin: unknown
}

export const HOST_ROWS: readonly HostRow[] = [
  { id: 'host', plugin: hostPlugin },
  { id: 'log', plugin: logPlugin },
  { id: 'project', plugin: projectPlugin },
  { id: 'editor', plugin: editorPlugin },
  { id: 'windows', plugin: windowsPlugin },
  { id: 'window-welcome', plugin: windowWelcomePlugin },
  { id: 'window-settings', plugin: windowSettingsPlugin },
  { id: 'workbench', plugin: workbenchPlugin }
]
