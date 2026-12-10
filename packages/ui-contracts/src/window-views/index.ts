import { useCallback, useSyncExternalStore, type ReactElement } from 'react'

/**
 * 窗口视图注册表：**窗口 id → 界面组件**。
 *
 * 内置窗口与第三方窗口走同一个 API（ADR 0009 / 0010）：
 * - 内置：花名册（生成物）在启动时预填；
 * - 第三方：它的 client bundle 在运行时 `registerWindowView`。
 *
 * 壳只查这张表，不认识任何具体窗口 id。
 */

/** 一个窗口的界面组件。 */
export type WindowView = (props: { reason: string | null }) => ReactElement | null

/**
 * 视图注册表。
 *
 * 注册返回撤销函数：插件被禁用 / 窗口包卸载时调用，视图立刻从表里消失。
 */
export class WindowViewRegistry {
  readonly #views = new Map<string, WindowView>()
  readonly #listeners = new Set<() => void>()

  /**
   * 注册一个窗口视图。
   *
   * @param windowId - 窗口 id
   * @param view - 界面组件
   * @returns 撤销函数
   * @throws {Error} 同一个 id 重复注册（两个包抢一扇窗是装配错误）
   */
  register(windowId: string, view: WindowView): () => void {
    if (this.#views.has(windowId)) throw new Error(`窗口视图 ${windowId} 已注册`)
    this.#views.set(windowId, view)
    this.#emit()

    return () => {
      if (this.#views.get(windowId) !== view) return
      this.#views.delete(windowId)
      this.#emit()
    }
  }

  /**
   * 取一个窗口视图。
   *
   * @param windowId - 窗口 id
   * @returns 界面组件；没注册时为 `undefined`
   */
  get(windowId: string): WindowView | undefined {
    return this.#views.get(windowId)
  }

  /**
   * 已注册的窗口 id（排障用）。
   *
   * @returns 窗口 id 列表
   */
  list(): string[] {
    return [...this.#views.keys()]
  }

  /**
   * 订阅变化（注册 / 撤销）。
   *
   * @param listener - 变化时调用
   * @returns 取消订阅函数
   */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  /**
   * 通知所有订阅者。
   */
  #emit(): void {
    for (const listener of this.#listeners) listener()
  }
}

/** 全局注册表：壳与（将来的）第三方 bundle 共享同一个实例。 */
export const windowViews = new WindowViewRegistry()

/**
 * 取一个窗口视图并跟随注册表变化（React Hook）。
 *
 * @param windowId - 窗口 id；`null` 表示启动信息不完整
 * @returns 界面组件；没有时为 `undefined`
 */
export function useWindowView(windowId: string | null): WindowView | undefined {
  const subscribe = useCallback((listener: () => void) => windowViews.subscribe(listener), [])
  const getSnapshot = useCallback(
    () => (windowId ? windowViews.get(windowId) : undefined),
    [windowId]
  )
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
