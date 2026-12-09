import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SettingsContent } from '@nide/window-settings/client'

describe('SettingsContent', () => {
  it('带项目路径时显示路径', () => {
    const html = renderToStaticMarkup(<SettingsContent projectPath={'D:\\book'} />)
    expect(html).toContain('D:\\book')
    expect(html).not.toContain('未指定项目')
  })

  it('没有项目时明确说"未指定"，不是空行', () => {
    const html = renderToStaticMarkup(<SettingsContent projectPath={null} />)
    expect(html).toContain('未指定项目')
  })

  it('标题与占位段都在', () => {
    const html = renderToStaticMarkup(<SettingsContent projectPath={null} />)
    expect(html).toContain('设置')
    expect(html).toContain('当前项目')
    expect(html).toContain('M1')
  })
})
