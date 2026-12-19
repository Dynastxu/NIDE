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

const render = (props: {
  projects?: readonly WelcomeProject[]
  error?: string | null
  busy?: boolean
}): string =>
  renderToStaticMarkup(
    <I18nProvider i18n={i18n}>
      <ProjectList
        projects={props.projects ?? []}
        error={props.error ?? null}
        busy={props.busy}
        onOpen={noop}
        onCreate={noop}
        onOpenDirectory={noop}
      />
    </I18nProvider>
  )

describe('ProjectList（项目页）', () => {
  it('没有项目时用 Empty 空状态（base 风格）', () => {
    const html = render({})
    expect(html).toContain('cn-empty')
    expect(html).toContain('data-slot="empty"')
    expect(html).toContain('还没有项目')
    expect(html).toContain('最近打开的项目会出现在这里')
  })

  it('列出名字与路径', () => {
    const html = render({ projects })
    expect(html).toContain('book-a')
    expect(html).toContain('D:\\book-b')
  })

  it('新建/打开按钮可用（不再禁用）', () => {
    const html = render({})
    expect(html).toContain('新建项目')
    expect(html).toContain('打开项目')
    expect(html).not.toMatch(/\sdisabled(?:=|\s|>)/)
  })

  it('右上角是新建项目按钮，不再提供刷新', () => {
    const html = render({ projects })
    expect(html).toContain('新建项目')
    expect(html).not.toContain('刷新')
  })

  it('有错误时显示错误', () => {
    expect(render({ error: 'host 未连接' })).toContain('host 未连接')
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
