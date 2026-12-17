/**
 * 快捷键注册表（ADR 0034）。
 *
 * 约定：`Mod` 在 macOS 上是 Meta（⌘），其它平台是 Ctrl；组合键写法如
 * `Mod+Shift+O`、`F2`、`Alt+ArrowLeft`。同一个规范化组合键只能属于一个 id，
 * 冲突时抛 {@link ShortcutConflictError}；同一个 id 重复注册视为热替换（HMR）。
 *
 * **按窗口隔离**：模块级单例 {@link shortcutRegistry} 活在各自的渲染进程里——每个
 * Electron `BrowserWindow` 是一个独立 JS realm，各自注册、各自监听 keydown，互不影响。
 * 测试里也可以直接 `new ShortcutRegistry()` 得到完全独立的实例。
 */

/** 快捷键冲突错误：两个不同的命令声明了同一组按键。 */
export class ShortcutConflictError extends Error {
  /**
   * @param keys - 规范化后的组合键
   * @param existingId - 已经占用它的命令 id
   * @param nextId - 试图注册的命令 id
   */
  constructor(
    readonly keys: string,
    readonly existingId: string,
    readonly nextId: string
  ) {
    super(`快捷键 ${keys} 已被 ${existingId} 占用，不能再注册给 ${nextId}`)
    this.name = 'ShortcutConflictError'
  }
}

/** 一条快捷键注册。 */
export interface ShortcutRegistration {
  /** 命令 id（全局唯一；菜单条目自动用条目 id 注册） */
  id: string
  /** 组合键，例如 `Mod+Shift+O` / `F2` */
  keys: string
  /** 触发时执行的动作 */
  run: () => void
  /** 焦点在输入框 / 编辑器里时是否仍然触发（默认 `false`，不抢键盘输入） */
  allowInEditable?: boolean
}

/** 注册表里的只读快照。 */
export interface ShortcutSnapshot {
  /** 命令 id */
  id: string
  /** 规范化后的组合键（Mod 已按平台展开） */
  keys: string
  /** 界面显示用的按键文本（Windows/Linux 如 `Ctrl+Shift+O`） */
  display: string
  /** 是否允许输入控件内触发 */
  allowInEditable: boolean
}

/** 解析后的按键组合。 */
interface ParsedShortcut {
  ctrl: boolean
  alt: boolean
  shift: boolean
  meta: boolean
  key: string
}

/** 检测当前平台是否为 macOS；没有 navigator（SSR / 测试）时按非 macOS 处理。 */
function isMac(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } })
    .userAgentData?.platform
  const text = platform || navigator.platform || navigator.userAgent || ''
  return /mac|iphone|ipad|ipod/i.test(text)
}

/** 规范化 event.key / 注册键名里的键。 */
function normalizeKey(key: string): string {
  const lower = key.toLowerCase()
  if (lower === ' ' || lower === 'space' || lower === 'spacebar') return 'space'
  return lower
}

/** 把 `Mod+Shift+O` 解析成修饰键 + 主键；非法写法抛 `Error`。 */
function parseShortcut(keys: string, mac = isMac()): ParsedShortcut {
  const tokens = keys
    .split('+')
    .map((token) => token.trim())
    .filter(Boolean)
  if (tokens.length === 0) throw new Error('快捷键不能为空')

  const parsed: ParsedShortcut = {
    ctrl: false,
    alt: false,
    shift: false,
    meta: false,
    key: ''
  }
  for (const raw of tokens) {
    const token = raw.toLowerCase()
    if (token === 'mod') {
      if (mac) parsed.meta = true
      else parsed.ctrl = true
    } else if (token === 'ctrl' || token === 'control') {
      parsed.ctrl = true
    } else if (token === 'alt' || token === 'option') {
      parsed.alt = true
    } else if (token === 'shift') {
      parsed.shift = true
    } else if (token === 'meta' || token === 'cmd' || token === 'command' || token === 'super') {
      parsed.meta = true
    } else if (parsed.key) {
      throw new Error(`快捷键 ${keys} 只能有一个主键`)
    } else {
      parsed.key = normalizeKey(raw)
    }
  }
  if (!parsed.key) throw new Error(`快捷键 ${keys} 缺少主键`)
  return parsed
}

/** 修饰键 + 主键 → 用于冲突检测的规范化字符串。 */
function comboKey(parsed: ParsedShortcut): string {
  return `${parsed.ctrl ? 'C' : ''}${parsed.alt ? 'A' : ''}${parsed.shift ? 'S' : ''}${
    parsed.meta ? 'M' : ''
  }:${parsed.key}`
}

/** 主键的显示名。 */
function displayKey(key: string): string {
  if (key === 'space') return 'Space'
  if (key.length === 1) return key.toUpperCase()
  return key.charAt(0).toUpperCase() + key.slice(1)
}

/**
 * 把快捷键写法格式化成界面显示文本（`Mod` 已按平台展开）。
 *
 * @param keys - 例如 `Mod+Shift+O`
 * @param mac - 是否按 macOS 展开 `Mod`；省略时读当前平台
 * @returns 显示文本，例如 `Ctrl+Shift+O` / `Cmd+Shift+O`
 * @throws {Error} 快捷键写法非法时
 */
export function formatShortcut(keys: string, mac = isMac()): string {
  const parsed = parseShortcut(keys, mac)
  const parts: string[] = []
  if (mac && parsed.meta) parts.push('Cmd')
  if (parsed.ctrl) parts.push('Ctrl')
  if (parsed.alt) parts.push('Alt')
  if (parsed.shift) parts.push('Shift')
  if (!mac && parsed.meta) parts.push('Meta')
  parts.push(displayKey(parsed.key))
  return parts.join('+')
}

/** 注册表内部保存的条目。 */
interface StoredShortcut {
  registration: ShortcutRegistration
  parsed: ParsedShortcut
  combo: string
  token: symbol
}

/**
 * 快捷键注册表。
 *
 * 只负责“冲突检测 + 键盘匹配 + 派发”，不碰 Electron；每个窗口一份实例。
 */
export class ShortcutRegistry {
  readonly #bindings = new Map<string, StoredShortcut>()
  readonly #byCombo = new Map<string, string>()

  /**
   * 注册一条快捷键。
   *
   * 同一个 id 再次注册会替换旧绑定（方便 HMR）；不同的 id 占用同一组按键会抛
   * {@link ShortcutConflictError}，不会悄悄覆盖。
   *
   * @param registration - 命令 id、按键、动作
   * @returns 撤销函数（只撤销自己注册的那一版，旧版本撤销不会误删新版本）
   * @throws {ShortcutConflictError} 按键已被其它 id 占用
   * @throws {Error} 按键写法非法时
   */
  register(registration: ShortcutRegistration): () => void {
    if (!registration.id) throw new Error('快捷键 id 不能为空')
    const parsed = parseShortcut(registration.keys)
    const combo = comboKey(parsed)
    const existing = this.#bindings.get(registration.id)
    const comboOwner = this.#byCombo.get(combo)

    if (comboOwner !== undefined && comboOwner !== registration.id) {
      throw new ShortcutConflictError(
        formatShortcut(registration.keys),
        comboOwner,
        registration.id
      )
    }

    if (existing) {
      if (existing.combo !== combo) this.#byCombo.delete(existing.combo)
      this.#bindings.delete(registration.id)
    }

    const token = Symbol(registration.id)
    this.#bindings.set(registration.id, { registration, parsed, combo, token })
    this.#byCombo.set(combo, registration.id)

    return () => {
      const current = this.#bindings.get(registration.id)
      if (current?.token !== token) return
      this.#bindings.delete(registration.id)
      if (this.#byCombo.get(combo) === registration.id) this.#byCombo.delete(combo)
    }
  }

  /**
   * 取某个命令当前的快捷键快照。
   *
   * @param id - 命令 id
   * @returns 快照；未注册时返回 `undefined`
   */
  get(id: string): ShortcutSnapshot | undefined {
    const stored = this.#bindings.get(id)
    if (!stored) return undefined
    const { registration } = stored
    return {
      id: registration.id,
      keys: formatShortcut(registration.keys),
      display: formatShortcut(registration.keys),
      allowInEditable: registration.allowInEditable === true
    }
  }

  /**
   * 列出当前窗口内的全部快捷键（按注册顺序）。
   *
   * @returns 快照列表
   */
  list(): readonly ShortcutSnapshot[] {
    return [...this.#bindings.values()].map(({ registration }) => ({
      id: registration.id,
      keys: formatShortcut(registration.keys),
      display: formatShortcut(registration.keys),
      allowInEditable: registration.allowInEditable === true
    }))
  }

  /**
   * 处理一次 keydown：匹配到就 `preventDefault()` 并执行动作。
   *
   * 默认不抢输入控件（input / textarea / select / contenteditable）里的键盘，
   * 除非注册时显式 `allowInEditable: true`；Monaco 的隐藏 textarea 也在保护范围内。
   *
   * @param event - 键盘事件（DOM KeyboardEvent 或测试里的同形对象）
   * @returns 命中并执行了某个快捷键时为 `true`
   */
  handleKeyDown(event: KeyboardEvent): boolean {
    if (event.defaultPrevented) return false
    const parsed: ParsedShortcut = {
      ctrl: event.ctrlKey === true,
      alt: event.altKey === true,
      shift: event.shiftKey === true,
      meta: event.metaKey === true,
      key: normalizeKey(event.key || '')
    }
    if (!parsed.key || ['control', 'alt', 'shift', 'meta'].includes(parsed.key)) return false
    const id = this.#byCombo.get(comboKey(parsed))
    if (id === undefined) return false
    const stored = this.#bindings.get(id)
    if (!stored) return false
    if (!stored.registration.allowInEditable && isEditableTarget(event.target)) return false
    event.preventDefault()
    stored.registration.run()
    return true
  }
}

/** 目标是不是正在捕获键盘的输入控件。 */
function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as { tagName?: unknown; isContentEditable?: unknown } | null
  if (!element || typeof element.tagName !== 'string') return false
  const tag = element.tagName.toUpperCase()
  return (
    tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable === true
  )
}

/** 当前窗口的快捷键单例（每个 BrowserWindow 一个 JS realm，天然按窗口隔离）。 */
export const shortcutRegistry = new ShortcutRegistry()
