import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SlotRegistry, TemplateContractError } from '@nide/ui-contracts'
import { Slot, SlotProvider } from '@nide/ui-contracts/renderer'
import { Button } from '@nide/ui/kit/Button'

describe('SlotRegistry', () => {
  it('注册前必须先声明', () => {
    const registry = new SlotRegistry()
    expect(() => registry.register('missing', Button)).toThrow(TemplateContractError)
  })

  it('未包装的组件不能注册', () => {
    const registry = new SlotRegistry()
    registry.declare('demo')
    const Plain = (): null => null
    expect(() => registry.register('demo', Plain as unknown as typeof Button)).toThrow(
      TemplateContractError
    )
  })

  it('keyed 插槽注册时必须带 key，同 key 覆盖', () => {
    const registry = new SlotRegistry()
    registry.declare('demo', 'keyed')
    expect(() => registry.register('demo', Button)).toThrow(TemplateContractError)

    registry.register('demo', Button, 'a')
    registry.register('demo', Button, 'b')
    expect(registry.count('demo')).toBe(2)

    registry.register('demo', Button, 'a')
    expect(registry.count('demo')).toBe(2)
  })

  it('撤销函数会把占位者移除', () => {
    const registry = new SlotRegistry()
    registry.declare('demo')
    const dispose = registry.register('demo', Button)
    expect(registry.count('demo')).toBe(1)
    dispose()
    expect(registry.count('demo')).toBe(0)
  })

  it('订阅在注册与撤销时都会被通知', () => {
    const registry = new SlotRegistry()
    registry.declare('demo')
    let calls = 0
    const unsubscribe = registry.subscribe('demo', () => {
      calls += 1
    })
    const dispose = registry.register('demo', Button)
    dispose()
    expect(calls).toBe(2)
    unsubscribe()
    registry.register('demo', Button)
    expect(calls).toBe(2)
  })
})

describe('<Slot>', () => {
  it('空插槽渲染 fallback', () => {
    const registry = new SlotRegistry()
    registry.declare('demo')
    const html = renderToStaticMarkup(
      <SlotProvider registry={registry}>
        <Slot name="demo" fallback={<span>空</span>} />
      </SlotProvider>
    )
    expect(html).toContain('空')
  })

  it('有占位者时渲染模板本身', () => {
    const registry = new SlotRegistry()
    registry.declare('demo')
    registry.register('demo', Button)

    const html = renderToStaticMarkup(
      <SlotProvider registry={registry}>
        <Slot name="demo" fallback={<span>空</span>} />
      </SlotProvider>
    )
    expect(html).toContain('<button')
  })
})
