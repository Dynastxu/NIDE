import type { Context, Plugin } from 'cordis'
import { WORKBENCH_WINDOW_DESCRIPTOR } from '../descriptor.ts'

/**
 * 工作台窗口的宿主半：注册描述符。
 *
 * 它不注册任何内容——七视图里放什么，由其他能力包贡献（后续 ADR 0027）。
 */
export const workbenchPlugin = {
  name: 'nide:workbench',
  inject: ['windows'],

  /**
   * 注册工作台窗口。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    ctx.windows.register(WORKBENCH_WINDOW_DESCRIPTOR)
  }
} satisfies Plugin

export default workbenchPlugin
