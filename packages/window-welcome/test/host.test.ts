import { describe, expect, it } from 'vitest'
import type { Context } from 'cordis'
import type { WindowDescriptor } from '@nide/core/contracts/window.ts'
import { WELCOME_WINDOW_DESCRIPTOR, windowWelcomePlugin } from '@nide/window-welcome'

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

describe('window-welcome（host 半）', () => {
  it('注册欢迎窗口描述符', () => {
    const { ctx, registered } = fakeContext()
    windowWelcomePlugin.apply(ctx)

    expect(registered).toHaveLength(1)
    expect(registered[0]).toMatchObject({ id: 'window-welcome' })
  })

  it('只依赖 windows，不依赖 project', () => {
    expect(windowWelcomePlugin.inject).toEqual(['windows'])
  })

  it('描述符带最小尺寸', () => {
    expect(WELCOME_WINDOW_DESCRIPTOR.minWidth).toBeGreaterThan(0)
    expect(WELCOME_WINDOW_DESCRIPTOR.minHeight).toBeGreaterThan(0)
  })
})
