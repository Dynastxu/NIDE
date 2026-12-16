import { afterEach, describe, expect, it } from 'vitest'
import { bootInfo, currentWindow, useHost, type BootInfo, type HostBridge } from '@nide/sdk'

/** 在 node 测试里伪造一个窗口全局。 */
function fakeWindow(host?: HostBridge, boot?: BootInfo): void {
  ;(globalThis as unknown as { window: unknown }).window = {
    ...(host ? { nideHost: host } : {}),
    ...(boot ? { __NIDE_BOOT__: boot } : {})
  }
}

/**
 * 造一个桥。
 *
 * `invoke` 的实现放在回调里，返回类型统一断言成 `HostBridge['invoke']` ——
 * 否则在 `.tsx` 里写泛型箭头函数会被当成 JSX（`<T>` 没有闭合标签）。
 */
function fakeBridge(handler: (...args: unknown[]) => unknown): HostBridge {
  return {
    available: () => true,
    invoke: ((...args: unknown[]) => Promise.resolve(handler(...args))) as HostBridge['invoke']
  }
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window
})

describe('useHost', () => {
  it('没有桥时 available 为 false，invoke 明确报错', async () => {
    fakeWindow()
    const host = useHost()
    expect(host.available()).toBe(false)
    await expect(host.invoke('project', 'list')).rejects.toThrow('host bridge is not available')
  })

  it('把 namespace / method / 参数原样交给桥，并返回结果', async () => {
    const calls: unknown[][] = []
    const host = fakeBridge((...args) => {
      calls.push(args)
      return { ok: true }
    })
    fakeWindow(host)

    const api = useHost()
    expect(api.available()).toBe(true)
    await expect(api.invoke('project', 'list', 1, 'two')).resolves.toEqual({ ok: true })
    expect(calls).toEqual([['project', 'list', 1, 'two']])
  })

  it('返回同一个稳定的门面对象（可安全放进 React 依赖数组）', () => {
    fakeWindow()
    expect(useHost()).toBe(useHost())
  })

  it('每次调用都重新读全局桥（host 重启后不用重新取门面）', async () => {
    const api = useHost()

    fakeWindow(fakeBridge(() => 'first'))
    await expect(api.invoke('x', 'y')).resolves.toBe('first')

    fakeWindow(fakeBridge(() => 'second'))
    await expect(api.invoke('x', 'y')).resolves.toBe('second')
  })
})

describe('启动信息', () => {
  it('读得到窗口 id / 语言 / 项目路径', () => {
    fakeWindow(undefined, { window: 'settings', locale: 'en-US', projectPath: null })
    expect(bootInfo()).toEqual({ window: 'settings', locale: 'en-US', projectPath: null })
    expect(currentWindow()).toBe('settings')
  })

  it('没有启动信息时返回 null，不猜默认窗口', () => {
    fakeWindow()
    expect(bootInfo()).toBeNull()
    expect(currentWindow()).toBeNull()
  })
})
