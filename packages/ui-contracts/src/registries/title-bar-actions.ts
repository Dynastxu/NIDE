import { useSyncExternalStore } from 'react'
import type { TemplateComponent } from '../templates/index.ts'

/**
 * 标题栏右侧的"窗口动作"注册表。
 *
 * 窗口包想在标题栏放按钮（比如欢迎页的"设置"），在挂载时注册一个**模板组件**，
 * 卸载时撤销；壳把它们排在窗口控制按钮左边。这样壳不需要认识任何具体窗口。
 */
export class TitleBarActionRegistry {
  #actions: readonly TemplateComponent[] = []
  readonly #listeners = new Set<() => void>()

  /**
   * 注册一个标题栏动作。
   *
   * @param action - 模板组件（无 props，点击行为自己处理）
   * @returns 撤销函数
   * @throws {Error} 同一个组件重复注册
   */
  register(action: TemplateComponent): () => void {
    if (this.#actions.includes(action)) throw new Error('标题栏动作重复注册')
    this.#actions = [...this.#actions, action]
    this.#emit()

    return () => {
      if (!this.#actions.includes(action)) return
      this.#actions = this.#actions.filter((item) => item !== action)
      this.#emit()
    }
  }

  /**
   * 当前动作（快照引用稳定，供 `useSyncExternalStore` 用）。
   *
   * @returns 模板组件列表
   */
  readonly list = (): readonly TemplateComponent[] => this.#actions

  /**
   * 订阅变化。
   *
   * @param listener - 变化时调用
   * @returns 取消订阅函数
   */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  /**
   * 通知订阅者。
   */
  #emit(): void {
    for (const listener of this.#listeners) listener()
  }
}

/** 全局注册表：壳与窗口包共享同一个实例。 */
export const titleBarActions = new TitleBarActionRegistry()

/**
 * 取当前标题栏动作并跟随注册表变化。
 *
 * @returns 模板组件列表
 */
export function useTitleBarActions(): readonly TemplateComponent[] {
  return useSyncExternalStore(titleBarActions.subscribe, titleBarActions.list, titleBarActions.list)
}
