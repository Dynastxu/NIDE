import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TitleBarActionRegistry, titleBarActions } from '@nide/ui'
import { defineTemplate } from '@nide/ui'

const Action = defineTemplate({ name: 'TestAction' }, () => <button type="button">action</button>)

describe('TitleBarActionRegistry', () => {
  it('注册 / 列出 / 撤销', () => {
    const registry = new TitleBarActionRegistry()
    const dispose = registry.register(Action)
    expect(registry.list()).toEqual([Action])

    dispose()
    expect(registry.list()).toEqual([])
  })

  it('重复注册同一个组件抛错', () => {
    const registry = new TitleBarActionRegistry()
    registry.register(Action)
    expect(() => registry.register(Action)).toThrow()
  })

  it('订阅在注册与撤销时都通知', () => {
    const registry = new TitleBarActionRegistry()
    let calls = 0
    const unsubscribe = registry.subscribe(() => {
      calls += 1
    })

    const dispose = registry.register(Action)
    dispose()
    expect(calls).toBe(2)

    unsubscribe()
    registry.register(Action)
    expect(calls).toBe(2)
  })

  it('全局注册表可渲染动作', () => {
    const dispose = titleBarActions.register(Action)
    try {
      const html = renderToStaticMarkup(
        <div>
          {titleBarActions.list().map((Item, index) => (
            <Item key={index} />
          ))}
        </div>
      )
      expect(html).toContain('action')
    } finally {
      dispose()
    }
  })
})
