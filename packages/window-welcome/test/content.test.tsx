import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WelcomeContent, type WelcomeProject } from '@nide/window-welcome/client'

const noop = (): void => {}

const projects: WelcomeProject[] = [
  { path: 'D:\\book-a', name: 'book-a' },
  { path: 'D:\\book-b', name: 'book-b' }
]

describe('WelcomeContent', () => {
  it('没有最近项目时给引导文案', () => {
    const html = renderToStaticMarkup(
      <WelcomeContent projects={[]} onOpen={noop} onCreate={noop} />
    )
    expect(html).toContain('还没有打开过项目')
    expect(html).toContain('NIDE')
  })

  it('列出最近项目的名字与路径', () => {
    const html = renderToStaticMarkup(
      <WelcomeContent projects={projects} onOpen={noop} onCreate={noop} />
    )
    expect(html).toContain('book-a')
    expect(html).toContain('D:\\book-b')
    expect(html).not.toContain('还没有打开过项目')
  })

  it('新建与打开按钮先禁用（等文件对话框能力）', () => {
    const html = renderToStaticMarkup(
      <WelcomeContent projects={[]} onOpen={noop} onCreate={noop} />
    )
    expect(html).toContain('新建项目')
    expect(html).toContain('打开项目')
    expect(html.match(/disabled/g)?.length).toBeGreaterThanOrEqual(2)
  })
})
