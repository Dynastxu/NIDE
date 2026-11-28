import { describe, expect, it } from 'vitest'
import type { Context } from 'cordis'
import type { WindowDescriptor } from '@nide/core/contracts/window.ts'
import { ERROR_WINDOW_DESCRIPTOR, windowErrorPlugin } from '@nide/window-error'

/** 造一个只收集注册动作的 ctx。 */
function fakeContext(): { ctx: Context; registered: WindowDescriptor[] } {
  const registered: WindowDescriptor[] = []
  const ctx = {
    windows: {
      register: (descriptor: WindowDescriptor) => {
        registered.push(descriptor)
        return () => {}
      }
    }
  } as unknown as Context
  return { ctx, registered }
}

describe('window-error', () => {
  it('注册错误窗口，id 用 core 的常量', () => {
    const { ctx, registered } = fakeContext()
    windowErrorPlugin.apply(ctx)

    expect(registered).toHaveLength(1)
    expect(registered[0]).toMatchObject({ id: 'window-error' })
    expect(registered[0]?.width).toBeGreaterThan(0)
    expect(registered[0]?.height).toBeGreaterThan(0)
  })

  it('描述符带最小尺寸（避免被缩到看不清）', () => {
    expect(ERROR_WINDOW_DESCRIPTOR.minWidth).toBeGreaterThan(0)
    expect(ERROR_WINDOW_DESCRIPTOR.minHeight).toBeGreaterThan(0)
  })

  it('inject 只依赖 windows（不依赖 project）', () => {
    expect(windowErrorPlugin.inject).toEqual(['windows'])
  })
})
