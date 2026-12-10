import { describe, expect, it } from 'vitest'
import type { Context } from 'cordis'
import type { WindowDescriptor, WindowOpenPlan } from '@nide/core/contracts/window.ts'
import { windowsLauncherPlugin } from '@nide/windows-launcher'

/**
 * 造一个能跑插件 `apply` 的最小 ctx。
 *
 * `provide` 会真的挂到 ctx 上，这样测试里能直接 `ctx.windows.register(...)`；
 * `waterfall` 用可替换的钩子模拟监听器。
 */
function fakeContext(options: { hasProject?: boolean } = {}): {
  ctx: Context
  handlers: Record<string, (...args: unknown[]) => unknown>
  waterfallCalls: WindowOpenPlan[]
  state: { onWaterfall?: (plan: WindowOpenPlan) => WindowOpenPlan }
} {
  const handlers: Record<string, (...args: unknown[]) => unknown> = {}
  const waterfallCalls: WindowOpenPlan[] = []
  const state: { onWaterfall?: (plan: WindowOpenPlan) => WindowOpenPlan } = {}

  const ctx = {
    host: {
      rpc: {
        register: (_namespace: string, table: Record<string, (...args: unknown[]) => unknown>) => {
          Object.assign(handlers, table)
        },
        unregister: () => {}
      }
    },
    project: { current: () => (options.hasProject ? { path: 'D:\\book' } : null) },
    provide: (name: string, value: unknown) => {
      ;(ctx as unknown as Record<string, unknown>)[name] = value
    },
    waterfall: async (
      _name: string,
      plan: WindowOpenPlan,
      next: (plan: WindowOpenPlan) => Promise<WindowOpenPlan>
    ): Promise<WindowOpenPlan> => {
      waterfallCalls.push(plan)
      return next(state.onWaterfall ? state.onWaterfall(plan) : plan)
    }
  } as unknown as Context

  return { ctx, handlers, waterfallCalls, state }
}

/** 注册一个窗口。 */
function registerWindow(ctx: Context, id: string, width = 1200, height = 800): void {
  const descriptor: WindowDescriptor = { id, width, height }
  ctx.windows.register(descriptor)
}

describe('windows/startup 瀑布事件', () => {
  it('没有监听器时用默认计划', async () => {
    const fake = fakeContext({ hasProject: true })
    windowsLauncherPlugin.apply(fake.ctx)
    registerWindow(fake.ctx, 'window-workbench')
    registerWindow(fake.ctx, 'window-error')

    const startup = fake.handlers.startup as () => Promise<WindowOpenPlan>
    await expect(startup()).resolves.toMatchObject({
      kind: 'direct',
      window: { id: 'window-workbench' }
    })
    expect(fake.waterfallCalls).toHaveLength(1)
  })

  it('监听器可以改写计划（例如强制开欢迎页）', async () => {
    const fake = fakeContext({ hasProject: true })
    windowsLauncherPlugin.apply(fake.ctx)
    registerWindow(fake.ctx, 'window-workbench')
    registerWindow(fake.ctx, 'window-welcome')
    registerWindow(fake.ctx, 'window-error')

    fake.state.onWaterfall = () => ({
      kind: 'direct',
      window: { id: 'window-welcome', width: 880, height: 560 }
    })

    const startup = fake.handlers.startup as () => Promise<WindowOpenPlan>
    await expect(startup()).resolves.toMatchObject({ window: { id: 'window-welcome' } })
  })

  it('没有项目时默认开欢迎页', async () => {
    const fake = fakeContext({ hasProject: false })
    windowsLauncherPlugin.apply(fake.ctx)
    registerWindow(fake.ctx, 'window-welcome')
    registerWindow(fake.ctx, 'window-error')

    const startup = fake.handlers.startup as () => Promise<WindowOpenPlan>
    await expect(startup()).resolves.toMatchObject({ window: { id: 'window-welcome' } })
  })

  it('监听器拿到的默认计划是「缺窗口就回退」之后的计划', async () => {
    const fake = fakeContext({ hasProject: true })
    windowsLauncherPlugin.apply(fake.ctx)
    // 只注册错误窗口：默认计划应该是 fallback
    registerWindow(fake.ctx, 'window-error')

    const startup = fake.handlers.startup as () => Promise<WindowOpenPlan>
    await startup()
    expect(fake.waterfallCalls[0]).toMatchObject({ kind: 'fallback', missing: 'window-workbench' })
  })
})
