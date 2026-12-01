import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RecentProjects, WelcomeContent, type WelcomeProject } from '@nide/window-welcome/client'

const noop = (): void => {}

const projects: WelcomeProject[] = [
  { path: 'D:\\book-a', name: 'book-a' },
  { path: 'D:\\book-b', name: 'book-b' }
]

describe('RecentProjects（左栏）', () => {
  it('没有最近项目时给引导文案', () => {
    const html = renderToStaticMarkup(<RecentProjects projects={[]} onOpen={noop} />)
    expect(html).toContain('还没有打开过项目')
  })

  it('列出名字与路径', () => {
    const html = renderToStaticMarkup(<RecentProjects projects={projects} onOpen={noop} />)
    expect(html).toContain('book-a')
    expect(html).toContain('D:\\book-b')
  })
})

describe('WelcomeContent（右栏）', () => {
  it('标题与说明', () => {
    const html = renderToStaticMarkup(<WelcomeContent onRefresh={noop} />)
    expect(html).toContain('NIDE')
    expect(html).toContain('写小说的 IDE')
  })

  it('新建/打开先禁用，刷新可用', () => {
    const html = renderToStaticMarkup(<WelcomeContent onRefresh={noop} />)
    expect(html).toContain('新建项目')
    expect(html).toContain('打开项目')
    expect(html.match(/disabled/g)?.length).toBeGreaterThanOrEqual(2)
  })

  it('有错误时显示错误', () => {
    const html = renderToStaticMarkup(<WelcomeContent onRefresh={noop} error="host 未连接" />)
    expect(html).toContain('host 未连接')
  })
})
