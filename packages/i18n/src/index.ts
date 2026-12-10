import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
  type ReactNode
} from 'react'

/**
 * 词条机制（ADR 0012）：按 locale 注册词条、按回落链解析、给 React 提供 `t()`。
 *
 * 只有机制，没有词条：词条来自 locale 变体包（`@nide/i18n-zh-cn` / `@nide/i18n-en-us`），
 * 由渲染进程启动时注册。缺 key 时**返回 key 本身**并记一条 warn——界面上看到
 * `welcome.projects.title` 比看到空白更容易排查。
 */

/** 一份词条：扁平 key → 文案。key 形如 `<namespace>.<area>.<name>`。 */
export type Messages = Readonly<Record<string, string>>

/** 词条工具。 */
export interface I18n {
  /** 当前 locale（BCP 47，例如 `zh-CN`） */
  readonly locale: string
  /**
   * 注册一份某 locale 的词条。
   *
   * @param locale - 词条所属 locale
   * @param messages - 扁平词条表
   * @returns 撤销函数
   */
  register(locale: string, messages: Messages): () => void
  /**
   * 切换当前 locale。
   *
   * @param locale - 目标 locale
   */
  setLocale(locale: string): void
  /**
   * 取一条文案。
   *
   * 回落链：当前 locale → 语言主标签（`zh-CN` → `zh`）→ 默认 locale（`zh-CN`）→ key。
   * 占位符写成 `{name}`，用 `vars` 替换。
   *
   * @param key - 词条 key
   * @param vars - 占位符值
   * @returns 文案；缺 key 时返回 key 本身
   */
  t(key: string, vars?: Record<string, string | number>): string
  /**
   * 订阅 locale / 词条变化。
   *
   * @param listener - 变化时调用
   * @returns 取消订阅函数
   */
  subscribe(listener: () => void): () => void
}

/** 创建词条工具时的选项。 */
export interface I18nOptions {
  /** 初始 locale */
  locale: string
  /** 回落 locale，默认 `zh-CN` */
  fallback?: string
}

/** 缺 key 时只警告一次，避免每次渲染刷屏。 */
const warned = new Set<string>()

/**
 * 创建一个词条工具。
 *
 * @param options - 初始 locale 与回落 locale
 * @returns 词条工具
 */
export function createI18n(options: I18nOptions): I18n {
  const dictionaries = new Map<string, Map<string, string>>()
  const listeners = new Set<() => void>()
  let locale = options.locale
  const fallback = options.fallback ?? 'zh-CN'

  const lookup = (target: string, key: string): string | undefined =>
    dictionaries.get(target)?.get(key)

  const base = (tag: string): string => tag.split('-')[0] ?? tag

  const i18n: I18n = {
    get locale() {
      return locale
    },

    register(target, messages) {
      const dictionary = new Map(Object.entries(messages))
      dictionaries.set(target, dictionary)
      for (const listener of listeners) listener()
      return () => {
        if (dictionaries.get(target) !== dictionary) return
        dictionaries.delete(target)
        for (const listener of listeners) listener()
      }
    },

    setLocale(next) {
      if (next === locale) return
      locale = next
      for (const listener of listeners) listener()
    },

    t(key, vars) {
      const value =
        lookup(locale, key) ??
        lookup(base(locale), key) ??
        lookup(fallback, key) ??
        lookup(base(fallback), key)

      if (value === undefined) {
        if (!warned.has(key)) {
          warned.add(key)
          console.warn(`[nide/i18n] 缺少词条 ${key}（locale=${locale}）`)
        }
        return key
      }

      if (!vars) return value
      return value.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in vars ? String(vars[name]) : match
      )
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }

  return i18n
}

/** React 上下文：由壳在启动时提供。 */
const I18nContext = createContext<I18n | null>(null)

/**
 * 提供词条工具的 Provider。
 *
 * @param props - `i18n` 与子节点
 * @returns Provider 元素
 */
export function I18nProvider(props: { i18n: I18n; children: ReactNode }): ReactNode {
  return createElement(I18nContext.Provider, { value: props.i18n }, props.children)
}

/**
 * 取当前词条工具（不订阅变化）。
 *
 * @returns 词条工具
 * @throws {Error} 没有 Provider 时
 */
export function useI18n(): I18n {
  const i18n = useContext(I18nContext)
  if (!i18n) throw new Error('useI18n 必须在 I18nProvider 内使用')
  return i18n
}

/**
 * 取 `t()` 并跟随 locale 变化重新渲染。
 *
 * @returns `t(key, vars)`
 */
export function useT(): I18n['t'] {
  const i18n = useI18n()
  return useSyncExternalStore(
    (listener) => i18n.subscribe(listener),
    () => i18n.t,
    () => i18n.t
  )
}
