import { useMemo, useSyncExternalStore } from 'react'
import type { TemplateComponent } from '../templates/index.ts'

/**
 * 标题栏视图贡献注册表（ADR 0034）。
 *
 * 窗口包 / 能力包把模板组件插进标题栏的 left / center / right 区域：
 * 项目包贡献当前项目 + 最近项目下拉，设置等默认按钮由壳放在 right 的窗口按钮左边。
 * 每个窗口各自一份渲染进程，注册表天然按窗口隔离。
 */

/** 标题栏的三个区域。 */
export type TitleBarRegion = 'left' | 'center' | 'right'

/** 一条标题栏视图贡献。 */
export interface TitleBarViewContribution {
  /** 视图 id（同一窗口内唯一） */
  id: string
  /** 插入哪个区域 */
  region: TitleBarRegion
  /** 同区域排序；越大越靠左（默认 0），同权重按注册顺序 */
  priority?: number
  /** 要渲染的模板组件（无 props） */
  component: TemplateComponent
}

/** 注册表内部记录。 */
interface TitleBarViewRecord {
  contribution: TitleBarViewContribution
  order: number
}

/**
 * 标题栏视图注册表。
 *
 * 只登记“哪个模板放进哪个区域”，不关心它画什么；顶栏布局由默认 UI 包负责。
 */
export class TitleBarViewRegistry {
  readonly #entries: TitleBarViewRecord[] = []
  readonly #listeners = new Set<() => void>()
  #order = 0
  #version = 0

  /** 当前快照版本号（Hook 依赖它重算）。 */
  get version(): number {
    return this.#version
  }

  /**
   * 注册一条标题栏视图。
   *
   * @param contribution - 视图 id、区域、优先级、模板组件
   * @returns 撤销函数（只撤销自己那一次注册）
   * @throws {Error} id 为空或同一个 id 重复注册时
   */
  register(contribution: TitleBarViewContribution): () => void {
    if (!contribution.id) throw new Error('标题栏视图 id 不能为空')
    if (this.#entries.some((entry) => entry.contribution.id === contribution.id)) {
      throw new Error(`标题栏视图 ${contribution.id} 已注册`)
    }
    const record: TitleBarViewRecord = { contribution, order: this.#order++ }
    this.#entries.push(record)
    this.#emit()

    return () => {
      const index = this.#entries.indexOf(record)
      if (index < 0) return
      this.#entries.splice(index, 1)
      this.#emit()
    }
  }

  /**
   * 取某个区域按优先级排好的模板组件。
   *
   * @param region - left / center / right
   * @returns 模板组件数组（priority 越大越靠左，同权重按注册顺序）
   */
  list(region: TitleBarRegion): readonly TemplateComponent[] {
    return this.#entries
      .filter((entry) => entry.contribution.region === region)
      .sort(
        (left, right) =>
          (right.contribution.priority ?? 0) - (left.contribution.priority ?? 0) ||
          left.order - right.order
      )
      .map((entry) => entry.contribution.component)
  }

  /**
   * 订阅注册 / 撤销变化。
   *
   * @param listener - 变化时调用
   * @returns 取消订阅函数
   */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  /** 通知订阅者。 */
  #emit(): void {
    this.#version += 1
    for (const listener of this.#listeners) listener()
  }
}

/** 当前窗口的标题栏视图注册表。 */
export const titleBarViews = new TitleBarViewRegistry()

/**
 * 取某个区域的标题栏视图并跟随注册表变化。
 *
 * @param region - left / center / right
 * @returns 模板组件数组
 */
export function useTitleBarViews(region: TitleBarRegion): readonly TemplateComponent[] {
  const version = useSyncExternalStore(
    (listener) => titleBarViews.subscribe(listener),
    () => titleBarViews.version,
    () => titleBarViews.version
  )
  return useMemo(() => titleBarViews.list(region), [region, version])
}
