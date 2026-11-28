import type { Context, Plugin } from 'cordis'
import { ERROR_WINDOW_DESCRIPTOR } from '../descriptor.ts'

/**
 * 错误窗口的宿主半：只做一件事——把描述符注册进 `ctx.windows`。
 *
 * 界面在 client 半（等客户端树建好再接）；这一半先保证"兜底目标存在"，
 * 因为启动器缺了它就只剩 `fatal`。
 */
export const windowErrorPlugin = {
  name: 'nide:window-error',
  inject: ['windows'],

  /**
   * 注册错误窗口。
   *
   * 窗口与宿主同生命周期：不需要注销，进程退出时一起结束。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    ctx.windows.register(ERROR_WINDOW_DESCRIPTOR)
  }
} satisfies Plugin

export default windowErrorPlugin
