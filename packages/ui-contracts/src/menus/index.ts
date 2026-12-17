import { useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { shortcutRegistry, type ShortcutRegistry } from '../shortcuts/index.ts'

/**
 * 菜单贡献模型（ADR 0034）。
 *
 * 顶栏菜单（menubar）和右键菜单共用这一套数据约定：
 * - 每个菜单有字符串 `id`；同 id 再注册菜单就是“往已有菜单里插入/合并条目”；
 * - 顶栏菜单用 `title` 出现在菜单栏，`priority` 越大越靠左；
 * - 菜单条目按 `group`（字符串 id，不显示）分组，组间只用分割线；未给 `group`
 *   的条目落在默认未分组 {@link DEFAULT_MENU_GROUP}；
 * - 条目的 `priority` 越大越靠上；组的顺序取组内最高的条目 priority（高的组在上）；
 * - 条目可带 icon、快捷键、操作或子菜单；快捷键交给 {@link ShortcutRegistry} 防冲突。
 */

/** 默认（未分组）的组 id；不显示，只用于分组与排序。 */
export const DEFAULT_MENU_GROUP = 'default'

/**
 * 菜单文案：可以直接是已翻译/数据性文本，也可以是接收 `t` 的函数。
 * 包在注册菜单时用 `(t) => t('menu.xxx')`，界面渲染时由 `useT()` 传入翻译函数。
 */
export type MenuText = string | ((t: (key: string) => string) => string)

/**
 * 解析菜单文案。
 *
 * @param text - 静态文本或 `(t) => string`
 * @param t - 翻译函数
 * @returns 最终显示文本
 */
export function resolveMenuText(text: MenuText, t: (key: string) => string): string {
  return typeof text === 'function' ? text(t) : text
}

/** 一个菜单条目（也用于子菜单）。 */
export interface MenuItem {
  /** 条目 id（用于快捷键命令 id 与稳定 key；同一菜单内应唯一） */
  id: string
  /** 显示名 */
  label: MenuText
  /** 分组 id；省略时归入 {@link DEFAULT_MENU_GROUP} */
  group?: string
  /** 同组内排序；越大越靠上，默认 0 */
  priority?: number
  /** 可选图标（Lucide 元素或任意 ReactNode） */
  icon?: ReactNode
  /** 可选快捷键写法，如 `Mod+Shift+O`；有 action 时会自动注册到快捷键表 */
  shortcut?: string
  /** 点击动作；与 `submenu` 二选一 */
  action?: () => void
  /** 子菜单条目；同样按分组/优先级排序 */
  submenu?: readonly MenuItem[]
  /** 禁用（不可点击） */
  disabled?: boolean
}

/** 一次菜单贡献（可只贡献条目，合并进已有菜单）。 */
export interface MenuContribution {
  /** 菜单 id */
  id: string
  /** 顶栏标题；提供它（或菜单已有标题）的菜单才会出现在菜单栏 */
  title?: MenuText
  /** 顶栏排序权重；越大越靠左，默认 0 */
  priority?: number
  /** 本次贡献的条目 */
  items: readonly MenuItem[]
}

/** 排好序的一组菜单条目。 */
export interface MenuGroup {
  /** 组 id（不显示） */
  id: string
  /** 组内按 priority 降序排好的条目 */
  items: readonly MenuItem[]
}

/** 某个菜单的只读视图（注册表合成后的结果）。 */
export interface MenuView {
  /** 菜单 id */
  id: string
  /** 顶栏标题；没有标题的是右键菜单等非顶栏菜单 */
  title?: MenuText
  /** 顶栏权重 */
  priority: number
  /** 分组后的条目（组按组内最高 priority 降序） */
  groups: readonly MenuGroup[]
  /** 同 groups 拍平后的条目顺序 */
  items: readonly MenuItem[]
}

/** 规范化子菜单、分组、排序后的结果。 */
function normalizeItems(items: readonly MenuItem[]): {
  groups: readonly MenuGroup[]
  flat: readonly MenuItem[]
} {
  interface Entry {
    item: MenuItem
    index: number
    priority: number
    group: string
  }
  interface GroupAcc {
    id: string
    order: number
    maxPriority: number
    entries: Entry[]
  }

  const groups = new Map<string, GroupAcc>()
  items.forEach((raw, index) => {
    const normalized: MenuItem = raw.submenu
      ? { ...raw, submenu: normalizeItems(raw.submenu).flat }
      : raw
    const priority = Number.isFinite(raw.priority) ? (raw.priority ?? 0) : 0
    const group = raw.group ?? DEFAULT_MENU_GROUP
    let accumulator = groups.get(group)
    if (!accumulator) {
      accumulator = { id: group, order: index, maxPriority: priority, entries: [] }
      groups.set(group, accumulator)
    }
    accumulator.maxPriority = Math.max(accumulator.maxPriority, priority)
    accumulator.entries.push({ item: normalized, index, priority, group })
  })

  const ordered = [...groups.values()].sort(
    (left, right) => right.maxPriority - left.maxPriority || left.order - right.order
  )
  const result: MenuGroup[] = ordered.map((group) => ({
    id: group.id,
    items: [...group.entries]
      .sort((left, right) => right.priority - left.priority || left.index - right.index)
      .map((entry) => entry.item)
  }))
  const flat = result.flatMap((group) => group.items)
  return { groups: result, flat }
}

/**
 * 把一组条目按约定分组排序。
 *
 * @param items - 原始条目
 * @returns 分组后的条目（组间用分割线；默认组排它自己的队列）
 */
export function groupMenuItems(items: readonly MenuItem[]): readonly MenuGroup[] {
  return normalizeItems(items).groups
}

/**
 * 把一组条目按约定分组排序后拍平。
 *
 * @param items - 原始条目
 * @returns 按最终显示顺序排列的条目
 */
export function sortMenuItems(items: readonly MenuItem[]): readonly MenuItem[] {
  return normalizeItems(items).flat
}

/** 注册表内部的一次贡献。 */
interface ContributionRecord {
  token: number
  items: readonly MenuItem[]
  disposeShortcuts: () => void
}

/** 注册表内部的菜单记录。 */
interface MenuRecord {
  id: string
  title?: MenuText
  priority: number
  order: number
  contributions: ContributionRecord[]
}

/** 收集条目树里需要声明快捷键的命令（按树先序）。 */
function collectShortcutItems(items: readonly MenuItem[], output: MenuItem[]): void {
  for (const item of items) {
    if (item.shortcut !== undefined && item.action !== undefined && !item.disabled) {
      output.push(item)
    }
    if (item.submenu) collectShortcutItems(item.submenu, output)
  }
}

/**
 * 菜单注册表：顶栏菜单与右键菜单的条目都按同一个约定合并、排序。
 *
 * 每个窗口一份（模块单例）；同一菜单 id 可被多个包分别贡献条目，
 * 注册返回的撤销函数只移除自己那一次贡献。
 */
export class MenuRegistry {
  readonly #menus = new Map<string, MenuRecord>()
  readonly #listeners = new Set<() => void>()
  readonly #shortcuts: ShortcutRegistry
  #nextToken = 1
  #nextOrder = 0
  #version = 0

  /**
   * @param shortcuts - 快捷键注册表；默认用当前窗口的 {@link shortcutRegistry}
   */
  constructor(shortcuts: ShortcutRegistry = shortcutRegistry) {
    this.#shortcuts = shortcuts
  }

  /** 当前快照版本号；订阅回调里递增，供 `useSyncExternalStore` 触发重算。 */
  get version(): number {
    return this.#version
  }

  /**
   * 注册一次菜单贡献。
   *
   * 同 id 的已有菜单会合并条目；提供 title/priority 时更新顶栏元数据。
   * 条目里的快捷键先注册（冲突时抛 `ShortcutConflictError`，不留下半截状态）。
   *
   * @param contribution - 菜单 id、可选标题/权重、条目
   * @returns 撤销函数：只移除本次贡献及其快捷键
   * @throws {Error} 菜单 id 为空或快捷键冲突 / 写法非法时
   */
  register(contribution: MenuContribution): () => void {
    if (!contribution.id) throw new Error('菜单 id 不能为空')

    const shortcutItems: MenuItem[] = []
    collectShortcutItems(contribution.items, shortcutItems)
    const disposers: Array<() => void> = []
    try {
      for (const item of shortcutItems) {
        disposers.push(
          this.#shortcuts.register({
            id: item.id,
            keys: item.shortcut ?? '',
            run: item.action ?? (() => {})
          })
        )
      }
    } catch (error) {
      for (const dispose of disposers) dispose()
      throw error
    }

    let menu = this.#menus.get(contribution.id)
    if (!menu) {
      menu = {
        id: contribution.id,
        ...(contribution.title !== undefined ? { title: contribution.title } : {}),
        priority: contribution.priority ?? 0,
        order: this.#nextOrder++,
        contributions: []
      }
      this.#menus.set(contribution.id, menu)
    } else {
      if (contribution.title !== undefined) menu.title = contribution.title
      if (contribution.priority !== undefined) menu.priority = contribution.priority
    }

    const token = this.#nextToken++
    menu.contributions.push({
      token,
      items: contribution.items,
      disposeShortcuts: () => {
        for (const dispose of disposers) dispose()
      }
    })
    this.#emit()

    return () => {
      const current = this.#menus.get(contribution.id)
      const record = current?.contributions.find((entry) => entry.token === token)
      if (!current || !record) return
      current.contributions = current.contributions.filter((entry) => entry.token !== token)
      record.disposeShortcuts()
      if (current.contributions.length === 0) this.#menus.delete(contribution.id)
      this.#emit()
    }
  }

  /**
   * 取一个菜单的合成视图（不要求有 title；右键菜单也可以有 id）。
   *
   * @param id - 菜单 id
   * @returns 排好序的菜单视图；没有注册过返回 `undefined`
   */
  get(id: string): MenuView | undefined {
    const menu = this.#menus.get(id)
    if (!menu) return undefined
    const { groups, flat } = normalizeItems(menu.contributions.flatMap((entry) => [...entry.items]))
    return {
      id: menu.id,
      ...(menu.title !== undefined ? { title: menu.title } : {}),
      priority: menu.priority,
      groups,
      items: flat
    }
  }

  /**
   * 顶栏菜单列表：只含有 title 的菜单，按 priority 降序（大的靠左），同权重按注册顺序。
   *
   * @returns 顶栏菜单视图
   */
  topLevel(): readonly MenuView[] {
    return [...this.#menus.values()]
      .map((menu) => ({ menu, view: this.get(menu.id) }))
      .filter(
        (entry): entry is { menu: MenuRecord; view: MenuView } =>
          entry.view !== undefined && entry.menu.title !== undefined && entry.view.groups.length > 0
      )
      .sort(
        (left, right) =>
          right.menu.priority - left.menu.priority || left.menu.order - right.menu.order
      )
      .map((entry) => entry.view)
  }

  /**
   * 全部菜单视图（含非顶栏菜单），按注册顺序。
   *
   * @returns 菜单视图列表
   */
  list(): readonly MenuView[] {
    return [...this.#menus.keys()].flatMap((id) => {
      const view = this.get(id)
      return view ? [view] : []
    })
  }

  /**
   * 订阅注册 / 撤销 / 合并变化。
   *
   * @param listener - 变化时调用
   * @returns 取消订阅函数
   */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  /** 通知订阅者快照已变化。 */
  #emit(): void {
    this.#version += 1
    for (const listener of this.#listeners) listener()
  }
}

/** 当前窗口的菜单注册表单例。 */
export const menus = new MenuRegistry()

/** 订阅菜单注册表版本号（给 Hook 用）。 */
function useMenuVersion(): number {
  return useSyncExternalStore(
    (listener) => menus.subscribe(listener),
    () => menus.version,
    () => menus.version
  )
}

/**
 * 取当前顶栏菜单并跟随注册表变化。
 *
 * @returns 顶栏菜单视图列表（按 priority 降序）
 */
export function useTopLevelMenus(): readonly MenuView[] {
  const version = useMenuVersion()
  // version 是快照依赖；menus.topLevel() 每次返回新数组，必须 memo 才能喂给 useSyncExternalStore 的消费者
  return useMemo(() => menus.topLevel(), [version])
}

/**
 * 取一个菜单视图并跟随注册表变化（右键菜单用）。
 *
 * @param id - 菜单 id；`null` 表示不取
 * @returns 菜单视图；没有注册过返回 `undefined`
 */
export function useMenu(id: string | null): MenuView | undefined {
  const version = useMenuVersion()
  // version 是注册表快照版本；它变化时重算菜单视图。
  return useMemo(() => (id === null ? undefined : menus.get(id)), [id, version])
}
