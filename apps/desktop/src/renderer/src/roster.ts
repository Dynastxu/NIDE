import { createElement, type ReactElement } from 'react'
import { ErrorView } from '@nide/window-error/client'

/**
 * 客户端花名册：**窗口 id → 界面组件**。
 *
 * 这个映射的归属是窗口包（`package.json` 的 `nide.client.entry` / `windowTypes`），
 * 不是渲染壳。M0 先手写；`gen:client-roster` 落地后由各窗口包的元数据生成
 * （ADR 0010），这份文件会被替换掉。
 *
 * 渲染壳只做 `CLIENT_WINDOWS[windowId]` 查表，不认识任何具体 id。
 */
export type WindowView = (props: { reason: string | null }) => ReactElement

export const CLIENT_WINDOWS: Readonly<Record<string, WindowView>> = {
  // 用 createElement 而不是 JSX：这份表以后由生成器产出，保持纯 TS 更好替换
  'window-error': ({ reason }) => createElement(ErrorView, { reason })
}
