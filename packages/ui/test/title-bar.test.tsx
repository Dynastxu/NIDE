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
  it('三段插槽都能渲染，未用的传 null', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <TitleBar
          slots={{
            left: <TitleBarLabel text="NIDE" />,
            center: <Center />,
            right: <WindowControls onMinimize={noop} onToggleMaximize={noop} onClose={noop} />
          }}
        />
      </I18nProvider>
    )
    expect(html).toContain('nide-titlebar__left')
    expect(html).toContain('nide-titlebar__center')
    expect(html).toContain('nide-titlebar__right')
    expect(html).toContain('NIDE')
    expect(html).toContain('center-slot')
  })

  it('插槽里放原生元素会报错（契约）', () => {
    expect(() =>
      renderToStaticMarkup(
        <TitleBar
          slots={
            {
              left: <span>裸元素</span>,
              center: null,
              right: null
            } as unknown as Parameters<typeof TitleBar>[0]['slots']
          }
        />
      )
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
