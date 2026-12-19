import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { defineTemplate } from '@nide/ui-contracts'
import { TitleBar, TitleBarLabel, WindowControls } from '@nide/ui'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const Center = defineTemplate({ name: 'TestCenter' }, () => <span>center-slot</span>)
const noop = (): void => {}

describe('TitleBar', () => {
  const renderTitleBar = (slots: Parameters<typeof TitleBar>[0]['slots']): string =>
    renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <TitleBar
          maximized={false}
          onMinimize={noop}
          onToggleMaximize={noop}
          onClose={noop}
          slots={slots}
        />
      </I18nProvider>
    )

  it('自带最左应用 icon、三段插槽与最右窗口控制按钮（未用的插槽传 null）', () => {
    const html = renderTitleBar({
      left: <TitleBarLabel text="left-slot" />,
      center: <Center />,
      right: <TitleBarLabel text="right-slot" />
    })
    expect(html).toContain('data-slot="titlebar-app-icon"')
    expect(html).toContain('nide-titlebar__app-mark')
    expect(html).toContain('nide-titlebar__left')
    expect(html).toContain('nide-titlebar__center')
    expect(html).toContain('nide-titlebar__right')
    expect(html).toContain('left-slot')
    expect(html).toContain('center-slot')
    expect(html).toContain('right-slot')
    // 三个窗口控制按钮由标题栏自己渲染
    expect(html).toContain('aria-label="最小化"')
    expect(html).toContain('aria-label="最大化"')
    expect(html).toContain('aria-label="关闭"')
    // 结构顺序：icon → 左/中/右插槽 → 窗口控制
    const iconAt = html.indexOf('data-slot="titlebar-app-icon"')
    const leftAt = html.indexOf('left-slot')
    const rightAt = html.indexOf('right-slot')
    const controlsAt = html.indexOf('nide-titlebar__controls')
    expect(iconAt).toBeGreaterThanOrEqual(0)
    expect(iconAt).toBeLessThan(leftAt)
    expect(rightAt).toBeLessThan(controlsAt)
  })

  it('所有插槽传 null 时仍可复用（只有 icon 与窗口控制）', () => {
    const html = renderTitleBar({ left: null, center: null, right: null })
    expect(html).toContain('data-slot="titlebar-app-icon"')
    expect(html).toContain('aria-label="关闭"')
  })

  it('插槽里放原生元素会报错（契约）', () => {
    expect(() =>
      renderTitleBar({
        left: <span>裸元素</span>,
        center: null,
        right: null
      } as unknown as Parameters<typeof TitleBar>[0]['slots'])
    ).toThrow()
  })
})

describe('WindowControls', () => {
  const render = (maximized?: boolean): string =>
    renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <WindowControls
          maximized={maximized}
          onMinimize={noop}
          onToggleMaximize={noop}
          onClose={noop}
        />
      </I18nProvider>
    )

  it('三个按钮都带 aria-label', () => {
    const html = render()
    expect(html).toContain('aria-label="最小化"')
    expect(html).toContain('aria-label="最大化"')
    expect(html).toContain('aria-label="关闭"')
  })

  it('最大化时中间按钮变成"还原"', () => {
    expect(render(true)).toContain('aria-label="还原"')
  })

  it('按钮区带 no-drag（否则点不到）', () => {
    expect(render()).toContain('nide-titlebar__no-drag')
  })

  it('图标是手写 SVG（CSS mask），不是特殊字符', () => {
    const html = render()
    expect(html).toContain('nide-icon--minimize')
    expect(html).toContain('nide-icon--maximize')
    expect(html).toContain('nide-icon--close')
    expect(html).not.toMatch(/[─□❐✕]/)
  })
})
