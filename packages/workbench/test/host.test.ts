import { describe, expect, it } from 'vitest'
import type { Context } from 'cordis'
import type { WindowDescriptor } from '@nide/core/contracts/window.ts'
import { WORKBENCH_WINDOW_DESCRIPTOR, workbenchPlugin } from '@nide/workbench'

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

describe('workbench（host 半）', () => {
  it('注册工作台窗口', () => {
    const { ctx, registered } = fakeContext()
    workbenchPlugin.apply(ctx)
    expect(registered[0]).toMatchObject({ id: 'window-workbench' })
  })

  it('只依赖 windows', () => {
    expect(workbenchPlugin.inject).toEqual(['windows'])
  })

  it('描述符够宽，放得下七视图', () => {
    expect(WORKBENCH_WINDOW_DESCRIPTOR.minWidth).toBeGreaterThanOrEqual(1024)
  })
})
