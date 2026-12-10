import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  CONTENT,
  assertSlotContent,
  configureTemplateChecks,
  defineInterface,
  defineTemplate,
  isTemplateComponent,
  templateMetaOf,
  TemplateContractError
} from '@nide/ui-contracts'
import { Button } from '@nide/ui/kit/Button'

describe('defineTemplate', () => {
  it('给组件挂上元数据，并能被识别', () => {
    const meta = templateMetaOf(Button)
    expect(meta).toMatchObject({ name: 'Button', kind: 'final', slots: [] })
    expect(meta?.interfaces).toContain('content')
    expect(isTemplateComponent(Button)).toBe(true)
  })

  it('插槽由接口推导：实现带插槽的接口就是组合模板', () => {
    const PanelInterface = defineInterface('panel.body', { body: CONTENT })
    const Panel = defineTemplate({ name: 'Panel', implements: [PanelInterface] }, (props) => (
      <div>{props.slots?.body}</div>
    ))

    expect(templateMetaOf(Panel)?.kind).toBe('combo')
    expect(templateMetaOf(Panel)?.slots.map((slot) => slot.key)).toEqual(['body'])
    expect(templateMetaOf(Panel)?.interfaces).toEqual(['content', 'panel.body'])
  })

  it('没包装过的组件不是模板', () => {
    const Plain = (): null => null
    expect(isTemplateComponent(Plain)).toBe(false)
  })
})

describe('接口（ADR 0024）', () => {
  const TitleInterface = defineInterface('card.title', {})
  const CardInterface = defineInterface('card', { head: TitleInterface })

  const Card = defineTemplate({ name: 'Card', implements: [CardInterface] }, (props) => (
    <div>{props.slots?.head}</div>
  ))
  const Title = defineTemplate({ name: 'Title', implements: [TitleInterface] }, () => <h2>t</h2>)
  const NotTitle = defineTemplate({ name: 'NotTitle' }, () => <span>x</span>)

  it('插槽要求接口，子模板没实现 → 报错', () => {
    expect(() => assertSlotContent(createElement(NotTitle), 'Card.head', TitleInterface)).toThrow(
      TemplateContractError
    )
  })

  it('子模板实现了要求的接口 → 通过', () => {
    expect(() => assertSlotContent(createElement(Title), 'Card.head', TitleInterface)).not.toThrow()
  })

  it('组合模板缺接口里的插槽 → 报错', () => {
    expect(() => renderToStaticMarkup(createElement(Card, { slots: {} as never }))).toThrow(
      /缺少接口要求的插槽 head/
    )
  })

  it('两个接口对同一插槽要求不同接口 → 定义时就报错', () => {
    const Other = defineInterface('card.other', { head: CONTENT })
    expect(() =>
      defineTemplate({ name: 'Broken', implements: [CardInterface, Other] }, (props) => (
        <div>{props.slots?.head}</div>
      ))
    ).toThrow(TemplateContractError)
  })
})

describe('契约校验', () => {
  it('终态模板收到 children → 报错', () => {
    expect(() =>
      renderToStaticMarkup(createElement(Button, { label: '保存' }, '多余内容'))
    ).toThrow(TemplateContractError)
  })

  it('组合模板缺少插槽 → 报错', () => {
    const PanelInterface = defineInterface('panel.body', { body: CONTENT })
    const Panel = defineTemplate({ name: 'Panel', implements: [PanelInterface] }, (props) => (
      <div>{props.slots?.body}</div>
    ))
    expect(() => renderToStaticMarkup(createElement(Panel, {}))).toThrow(TemplateContractError)
  })

  it('插槽里放原生元素 → 报错', () => {
    expect(() => assertSlotContent(createElement('div'), 'demo.body')).toThrow(
      TemplateContractError
    )
  })

  it('插槽里放未包装的组件 → 报错', () => {
    const Plain = (): null => null
    expect(() => assertSlotContent(createElement(Plain), 'demo.body')).toThrow(
      TemplateContractError
    )
  })

  it('模板元素与空位是合法的', () => {
    expect(() =>
      assertSlotContent(createElement(Button, { label: '保存' }), 'demo.body')
    ).not.toThrow()
    expect(assertSlotContent(null, 'demo.body')).toBeNull()
    expect(assertSlotContent(false, 'demo.body')).toBe(false)
  })

  it('warn 策略下只警告、不抛错', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    configureTemplateChecks('warn')
    try {
      expect(() => assertSlotContent(createElement('section'), 'warn.case')).not.toThrow()
      expect(warn).toHaveBeenCalledTimes(1)
    } finally {
      configureTemplateChecks('throw')
      warn.mockRestore()
    }
  })
})
