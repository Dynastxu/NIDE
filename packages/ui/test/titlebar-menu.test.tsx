import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { defineTemplate, menus } from '@nide/ui-contracts'
import { TitleBarLeading, TitleBarSettingsButton } from '@nide/ui'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const render = (node: React.ReactNode): string =>
  renderToStaticMarkup(<I18nProvider i18n={i18n}>{node}</I18nProvider>)

const ProjectView = defineTemplate({ name: 'TestProjectView' }, () => (
  <span data-testid="project-view">project-view</span>
))
const noop = (): void => {}

describe('TitleBarLeading', () => {
  it('菜单未展开时显示菜单按钮与左区域贡献视图', () => {
    const html = render(
      <TitleBarLeading
        menuOpen={false}
        onToggleMenu={noop}
        onMenuAction={noop}
        views={[ProjectView]}
      />
    )
    expect(html).toContain('aria-label="菜单"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('project-view')
    expect(html).not.toContain('role="menubar"')
  })

  it('菜单展开时左区域切为菜单栏，隐藏贡献视图；菜单栏读注册表', () => {
    const dispose = menus.register({
      id: 'test.menu',
      title: (t) => t('menu.project.title'),
      priority: 999,
      items: [
        {
          id: 'test.menu.open',
          label: (t) => t('menu.project.open'),
          shortcut: 'Mod+O',
          action: noop
        }
      ]
    })
    try {
      const html = render(
        <TitleBarLeading menuOpen onToggleMenu={noop} onMenuAction={noop} views={[ProjectView]} />
      )
      expect(html).toContain('aria-expanded="true"')
      expect(html).not.toContain('project-view')
      expect(html).toContain('项目')
      expect(html).toContain('role="menubar"')
    } finally {
      dispose()
    }
  })
})

describe('TitleBarSettingsButton', () => {
  it('默认设置按钮带可读名称与图标', () => {
    const html = render(<TitleBarSettingsButton onClick={noop} />)
    expect(html).toContain('aria-label="设置"')
    expect(html).toContain('lucide-settings')
  })
})
