import { describe, expect, it } from 'vitest'
import type { Context } from 'cordis'
import type { WindowDescriptor } from '@nide/core/contracts/window.ts'
import { SETTINGS_WINDOW_DESCRIPTOR, windowSettingsPlugin } from '@nide/window-settings'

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

describe('window-settings（host 半）', () => {
  it('注册设置窗口', () => {
    const { ctx, registered } = fakeContext()
    windowSettingsPlugin.apply(ctx)
    expect(registered[0]).toMatchObject({ id: 'window-settings' })
  })

  it('只依赖 windows，不依赖 project', () => {
    expect(windowSettingsPlugin.inject).toEqual(['windows'])
  })

  it('描述符带最小尺寸', () => {
    expect(SETTINGS_WINDOW_DESCRIPTOR.minWidth).toBeGreaterThan(0)
    expect(SETTINGS_WINDOW_DESCRIPTOR.minHeight).toBeGreaterThan(0)
  })
})
