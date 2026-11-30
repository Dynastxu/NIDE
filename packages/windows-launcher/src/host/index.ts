import type { Context, Plugin } from 'cordis'
import type { WindowDescriptor, WindowOpenPlan } from '@nide/core/contracts/window.ts'
import { WindowsService } from '../service.ts'

/**
 * 补上 `ctx.windows`：窗口注册表 + 启动规则。
 *
 * 窗口包 `inject: ['windows']`，在 `apply` 里注册自己的描述符；主进程通过
 * `windows.startup` / `windows.plan` 拿"开哪扇、多大"。
 */
declare module 'cordis' {
  interface Context {
    windows: WindowsService
  }

  interface Events {
    /**
     * 启动窗口的瀑布事件：插件可以改写最终打开的窗口。
     *
     * 参数是**默认计划**（`windows-launcher` 按"有项目 → project，否则 welcome"算出来的）
     * 与 `next` 延续。监听器可以：
     * - 直接 `return next(plan)` 放行（可先改 `plan`）；
     * - 不调用 `next` → 否决，本次启动不建窗（例如"等插件加载完再决定"）；
     * - 直接返回一个新计划 → 覆盖（不再调用 `next`）。
     */
    'windows/startup'(
      plan: WindowOpenPlan,
      next: (plan: WindowOpenPlan) => Promise<WindowOpenPlan>
    ): Promise<WindowOpenPlan>
  }
}

/**
 * 窗口启动器插件。
 *
 * 依赖 `host`（RPC）与 `project`（启动规则要看当前有没有项目）。
 */
export const windowsLauncherPlugin = {
  name: 'nide:windows-launcher',
  inject: ['host', 'project'],

  /**
   * 挂载窗口服务。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    const service = new WindowsService()
    ctx.provide('windows', service)

    ctx.host.rpc.register('windows', {
      /**
       * 启动时开哪扇（主进程在 window-ready 之前调用）。
       *
       * 先算默认计划，再交给 `windows/startup` 瀑布事件；没有监听器时就是默认计划。
       */
      startup: async (): Promise<WindowOpenPlan> => {
        const base = service.startup(ctx.project.current() !== null)
        return ctx.waterfall('windows/startup', base, async (plan: WindowOpenPlan) => plan)
      },
      /** 按 id 开一扇（用户点"设置"这类） */
      plan: (id: unknown): WindowOpenPlan => service.plan(typeof id === 'string' ? id : ''),
      /** 已注册的窗口（排障用） */
      list: (): WindowDescriptor[] => service.list(),
      /** 注册表里有没有某个 id */
      has: (id: unknown): boolean => service.plan(String(id)).kind === 'direct'
    })
  }
} satisfies Plugin

export default windowsLauncherPlugin
