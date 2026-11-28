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
      /** 启动时开哪扇（主进程在 window-ready 之前调用） */
      startup: (): WindowOpenPlan => service.startup(ctx.project.current() !== null),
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
