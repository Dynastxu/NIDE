import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider, createI18n } from '@nide/i18n'
import { messages as zhMessages } from '@nide/i18n-zh-cn'
import { PluginList, ProjectList, type WelcomeProject } from '@nide/welcome/client'

const i18n = createI18n({ locale: 'zh-CN' })
i18n.register('zh-CN', zhMessages)

const noop = (): void => {}

const projects: WelcomeProject[] = [
  { path: 'D:\\book-a', name: 'book-a' },
  { path: 'D:\\book-b', name: 'book-b' }
]

describe('ProjectList（项目页）', () => {
  it('没有项目时用 Empty 空状态（base 风格）', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <ProjectList projects={[]} onOpen={noop} onRefresh={noop} />
      </I18nProvider>
    )
    expect(html).toContain('cn-empty')
    expect(html).toContain('data-slot="empty"')
    expect(html).toContain('还没有项目')
    expect(html).toContain('最近打开的项目会出现在这里')
  })

  it('列出名字与路径', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <ProjectList projects={projects} onOpen={noop} onRefresh={noop} />
      </I18nProvider>
    )
    expect(html).toContain('book-a')
    expect(html).toContain('D:\\book-b')
  })

  it('新建/打开先禁用', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <ProjectList projects={[]} onOpen={noop} onRefresh={noop} />
      </I18nProvider>
    )
    expect(html).toContain('新建项目')
    expect(html).toContain('打开项目')
    expect(html.match(/disabled/g)?.length).toBeGreaterThanOrEqual(2)
  })

  it('有错误时显示错误', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <ProjectList projects={[]} onOpen={noop} onRefresh={noop} error="host 未连接" />
      </I18nProvider>
    )
    expect(html).toContain('host 未连接')
  })
})

describe('PluginList（插件页）', () => {
  it('用 Empty 说明还没做，而不是给假按钮', () => {
    const html = renderToStaticMarkup(
      <I18nProvider i18n={i18n}>
        <PluginList />
      </I18nProvider>
    )
    expect(html).toContain('cn-empty')
    expect(html).toContain('插件管理还没做')
    expect(html).not.toContain('<button')
  })
})
