import { describe, expect, it } from 'vitest'
import type { Context } from 'cordis'
import type { WindowsService } from '@nide/windows'
import { ERROR_WINDOW_DESCRIPTOR, windowsPlugin } from '@nide/windows'

/**
 * 造一个最小的宿主上下文：`provide` 收集服务，RPC 注册表吞掉调用。
 *
 * @returns 上下文与捕获到的窗口服务
 */
function fakeContext(): { ctx: Context; service: () => WindowsService } {
  let provided: WindowsService | undefined

  const ctx = {
    provide: (_name: string, value: WindowsService) => {
      provided = value
    },
    host: { rpc: { register: () => {} } },
    project: { current: () => null },
    waterfall: async (_event: string, base: unknown) => base
  } as unknown as Context

  return {
    ctx,
    service: () => {
      if (!provided) throw new Error('windows 服务没有提供')
      return provided
    }
  }
}

describe('windows（宿主半）', () => {
  it('提供 ctx.windows，并注册错误窗口', () => {
    const { ctx, service } = fakeContext()
    windowsPlugin.apply(ctx)

    expect(
      service()
        .list()
        .map((item) => item.id)
    ).toEqual(['window-error'])
  })

  it('错误窗口 id 用 core 的常量，带最小尺寸', () => {
    expect(ERROR_WINDOW_DESCRIPTOR.id).toBe('window-error')
    expect(ERROR_WINDOW_DESCRIPTOR.minWidth).toBeGreaterThan(0)
    expect(ERROR_WINDOW_DESCRIPTOR.minHeight).toBeGreaterThan(0)
  })

  it('依赖 host 与 project（启动规则要看有没有项目）', () => {
    expect(windowsPlugin.inject).toEqual(['host', 'project'])
  })
})
