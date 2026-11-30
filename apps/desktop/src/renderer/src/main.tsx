import React from 'react'
import { createRoot } from 'react-dom/client'
import type { BootInfo } from '@nide/sdk'
import { CLIENT_WINDOWS } from './roster.ts'

/**
 * 渲染进程的引导壳。
 *
 * 它**不选窗口**，也不认识任何具体窗口 id：
 * - 窗口 id 由 `windows-launcher` 的计划决定，经 main → `--nide-window=` → preload 传下来；
 * - 界面组件由花名册（`roster.ts`，将来由 `gen:client-roster` 生成）按 id 提供。
 *
 * 这里只做两件事：查表、把壳级的失败显示出来。
 */

/**
 * 壳级失败提示：花名册里没有这扇窗的界面，或启动信息没注入。
 *
 * 它不是某个窗口的界面，所以不复用 `window-error` 的组件——那会把"壳的问题"和
 * "窗口的问题"混在一起。
 *
 * @param props - 缺失的窗口 id 与原因
 * @returns 提示界面
 */
function ShellFailure(props: { missing?: string; reason?: string | null }): React.ReactElement {
  return (
    <main className="nide-error">
      <h1>界面不可用</h1>
      <p className="nide-error__detail">
        {props.missing ? (
          <>
            花名册里没有窗口 <code>{props.missing}</code> 的界面。
          </>
        ) : (
          '启动信息没有注入（preload 未生效）。'
        )}
      </p>
      {props.reason ? <pre className="nide-error__reason">{props.reason}</pre> : null}
    </main>
  )
}

/**
 * 按启动信息查表。
 *
 * @param boot - preload 注入的启动信息
 * @returns 该窗口的界面
 */
function renderBoot(boot: BootInfo): React.ReactElement {
  if (!boot.window)
    return <ShellFailure reason="启动信息缺少窗口 id（建窗时没带 --nide-window=）" />
  const View = CLIENT_WINDOWS[boot.window]
  if (!View) return <ShellFailure missing={boot.window} reason={boot.reason} />
  return <View reason={boot.reason ?? null} />
}

const container = document.getElementById('root')
if (!container) throw new Error('渲染入口缺少 #root')

const boot = window.__NIDE_BOOT__
createRoot(container).render(
  <React.StrictMode>
    {boot ? renderBoot(boot) : <ShellFailure reason="启动信息没有注入（preload 未生效）" />}
  </React.StrictMode>
)
