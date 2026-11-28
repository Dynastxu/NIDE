import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ErrorView } from '@nide/window-error/client'

describe('ErrorView', () => {
  it('显示缺失的窗口 id', () => {
    const html = renderToStaticMarkup(<ErrorView missing="window-project" />)
    expect(html).toContain('窗口打不开')
    expect(html).toContain('window-project')
  })

  it('显示失败原因', () => {
    const html = renderToStaticMarkup(<ErrorView reason={'project.yaml 第 3 行：未知键 nope'} />)
    expect(html).toContain('project.yaml 第 3 行')
  })

  it('没有缺失项时给通用说明', () => {
    const html = renderToStaticMarkup(<ErrorView />)
    expect(html).toContain('启动过程中出错了')
  })
})
