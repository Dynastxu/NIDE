import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WindowViewRegistry, useWindowView, windowViews } from '@nide/ui-contracts'

describe('WindowViewRegistry', () => {
  it('注册、取、注销', () => {
    const registry = new WindowViewRegistry()
    const view = (): React.ReactElement => <div>hi</div>

    const dispose = registry.register('window-a', view)
    expect(registry.get('window-a')).toBe(view)
    expect(registry.list()).toEqual(['window-a'])

    dispose()
    expect(registry.get('window-a')).toBeUndefined()
    expect(registry.list()).toEqual([])
  })

  it('同一个 id 重复注册抛错', () => {
    const registry = new WindowViewRegistry()
    registry.register('window-a', () => <div />)
    expect(() => registry.register('window-a', () => <div />)).toThrow('已注册')
  })

  it('注销只撤销自己那一次注册', () => {
    const registry = new WindowViewRegistry()
    const dispose = registry.register('window-a', () => <div />)
    dispose()
    dispose()
    expect(registry.list()).toEqual([])
  })

  it('订阅在注册与注销时都通知', () => {
    const registry = new WindowViewRegistry()
    let calls = 0
    const unsubscribe = registry.subscribe(() => {
      calls += 1
    })

    const dispose = registry.register('window-a', () => <div />)
    dispose()
    expect(calls).toBe(2)

    unsubscribe()
    registry.register('window-b', () => <div />)
    expect(calls).toBe(2)
  })
})

describe('useWindowView', () => {
  it('取到注册表里的视图', () => {
    const dispose = windowViews.register('test-window', () => <div>from-registry</div>)
    try {
      function Probe(): React.ReactElement {
        const view = useWindowView('test-window')
        return view ? <>{view({ reason: null })}</> : <span>none</span>
      }
      expect(renderToStaticMarkup(<Probe />)).toContain('from-registry')
    } finally {
      dispose()
    }
  })

  it('没注册时返回 undefined', () => {
    function Probe(): React.ReactElement {
      const view = useWindowView('missing-window')
      return <span>{view ? 'has' : 'none'}</span>
    }
    expect(renderToStaticMarkup(<Probe />)).toContain('none')
  })
})
