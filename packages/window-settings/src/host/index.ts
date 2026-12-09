import type { Context, Plugin } from 'cordis'
import { SETTINGS_WINDOW_DESCRIPTOR } from '../descriptor.ts'

/**
 * 设置窗口的宿主半：注册描述符。
 *
 * 它不需要 `project`：设置窗口可能在没有项目时打开（从欢迎页），
 * 项目路径是建窗时通过 `--nide-project=` 传给渲染进程的。
 */
export const windowSettingsPlugin = {
  name: 'nide:window-settings',
  inject: ['windows'],

  /**
   * 注册设置窗口。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    ctx.windows.register(SETTINGS_WINDOW_DESCRIPTOR)
  }
} satisfies Plugin

export default windowSettingsPlugin
