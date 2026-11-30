import React from 'react'
import { createRoot } from 'react-dom/client'
import type { BootInfo } from '@nide/sdk'
import { ErrorView } from '@nide/window-error/client'

/**
 * 渲染进程的引导壳。
 *
 * 它**不选窗口**：窗口 id 由 `windows-launcher` 的计划决定，经 main → `--nide-window=`
 * → preload → `__NIDE_BOOT__` 传下来。这里只做一件事：按 id 选界面。
 *
 * 选界面的映射最终由花名册生成物（ADR 0010）提供；M0 只有一扇窗，先手写。
 */

/**
 * 按启动信息选界面。
 *
 * @param boot - preload 注入的启动信息
 * @returns 该窗口的根组件
 */
function viewFor(boot: BootInfo): React.ReactElement {
  switch (boot.window) {
    case 'window-error':
      return <ErrorView reason={boot.reason} />
    default:
      // 该窗口的 client 半还没做：显示"缺什么"，而不是假装自己是别的窗口
      return <ErrorView missing={boot.window} reason={boot.reason} />
  }
}

const container = document.getElementById('root')
if (!container) throw new Error('渲染入口缺少 #root')

const boot = window.__NIDE_BOOT__
createRoot(container).render(
  <React.StrictMode>
    {boot ? (
      viewFor(boot)
    ) : (
      // 没有启动信息是 preload / 启动链路的 bug：不编造窗口 id，只报原因
      <ErrorView reason="启动信息没有注入（preload 未生效）" />
    )}
  </React.StrictMode>
)
