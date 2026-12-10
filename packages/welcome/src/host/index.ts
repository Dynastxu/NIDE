import type { Context, Plugin } from 'cordis'
import { WELCOME_WINDOW_DESCRIPTOR } from '../descriptor.ts'

/**
 * 欢迎窗口的宿主半：把描述符注册进 `ctx.windows`。
 *
 * 界面在 client 半；启动时 `windows-launcher` 在没有项目的情况下会选中它。
 */
export const windowWelcomePlugin = {
  name: 'nide:window-welcome',
  inject: ['windows'],

  /**
   * 注册欢迎窗口。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    ctx.windows.register(WELCOME_WINDOW_DESCRIPTOR)
  }
} satisfies Plugin

export default windowWelcomePlugin
