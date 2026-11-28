import React from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorView } from '@nide/window-error/client'

/**
 * 预览入口：在浏览器里直接渲染窗口界面，不需要 Electron。
 *
 * 查询参数：
 * - `window=window-error`：要预览哪扇窗（现在只有 `window-error`）
 * - `missing=window-project`：错误窗口要显示的"哪个窗口没找到"
 * - `reason=...`：失败原因
 *
 * 目的：窗口的 client 半一写完就能看，不用等主进程 / preload / 客户端树全部接通。
 */
function App(): React.ReactElement {
  const params = new URLSearchParams(window.location.search)
  const windowId = params.get('window') ?? 'window-error'

  if (windowId !== 'window-error') {
    return <ErrorView missing={windowId} reason="预览页还没有这扇窗的界面。" />
  }

  return <ErrorView missing={params.get('missing')} reason={params.get('reason')} />
}

const container = document.getElementById('root')
if (!container) throw new Error('预览页缺少 #root')
createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
