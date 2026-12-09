import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react'

/**
 * 模板契约（ADR 0006）：UI 只有三种东西 —— 窗口、模板、插槽。
 *
 * 这一层只做三件事：
 * 1. `defineTemplate` 给组件挂上元数据；
 * 2. 用类型把"插槽里只能放模板"表达出来（{@link SlotContent}）；
 * 3. 运行期兜底校验 —— 插件 bundle 是运行时才出现的，类型管不到它。
 *
 * 元数据用一个**全局固定的字符串键**（{@link TEMPLATE_META_KEY}）而不是模块内的 Symbol：
 * 插件 bundle 是另一个模块实例，只有跨实例也认得的键才有效。用字符串而不是
 * `Symbol.for(...)`，是因为 `Symbol.for` 的类型是 `symbol` 而不是 `unique symbol`，
 * 没法直接当类型字面量的计算属性。
 */

/** 模板元数据挂在组件上的键。跨 bundle 必须用同一个字符串。 */
export const TEMPLATE_META_KEY = '__nideTemplate'

/** 模板种类：终态（无插槽）与组合（必须有插槽）。 */
export type TemplateKind = 'final' | 'combo'

/** 挂在模板组件上的元数据。 */
export interface TemplateMeta {
  /** 模板名，用于报错与调试 */
  name: string
  /** 种类 */
  kind: TemplateKind
  /** 声明的插槽名；终态模板为空数组 */
  slots: readonly string[]
}

/**
 * 一个插槽里允许放的东西。
 *
 * 只接受**模板元素**，外加 `null` / `false` 表示空位；放多个模板用**数组**
 * （数组里的每一项仍然逐个校验）。原生 DOM、文本、第三方组件都不在这个联合里
 * —— 编译期就挡住（ADR 0006）。
 */
export type SlotContent =
  ReactElement<unknown, TemplateComponent> | readonly SlotContent[] | null | false

/** 一组具名插槽的内容。 */
export type Slots<K extends string = string> = { readonly [P in K]: SlotContent }

/**
 * 带模板元数据的组件类型。
 *
 * props 用 `any` 是**故意的**：插槽值要能接受任意模板（`TemplateComponent<ButtonProps>`
 * 也要能赋给 `TemplateComponent`），而函数参数是逆变的。用 `never` 会让组件不再满足
 * `JSXElementConstructor` 的约束；用 `unknown` 会让具体模板不可赋值。
 * 约束的真正来源是那个必需的元数据属性，而不是 props 的类型。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- 见上面的说明
export type TemplateComponent<P = any> = ((props: P) => ReactElement | null) & {
  readonly [TEMPLATE_META_KEY]: TemplateMeta
}

/** `defineTemplate` 的选项。 */
export interface TemplateOptions<K extends string = string> {
  /** 模板名（报错与调试用） */
  name: string
  /** 声明的插槽名；省略或空数组 = 终态模板 */
  slots?: readonly K[]
}

/** 模板组件收到的额外 props。 */
export interface TemplateSlotsProp<K extends string = string> {
  /** 组合模板必填；终态模板禁止 */
  slots?: Slots<K>
  /** 模板不接收 children（终态模板的内容只能走 props） */
  children?: never
}

/** 校验失败时抛出的错误，带上模板名与插槽名，便于定位。 */
export class TemplateContractError extends Error {
  /**
   * @param message - 说明哪里不合法
   */
  constructor(message: string) {
    super(message)
    this.name = 'TemplateContractError'
  }
}

/** 校验策略：开发期抛错，打包版只警告一次（ADR 0006）。 */
let violationMode: 'throw' | 'warn' = 'throw'
const warned = new Set<string>()

/**
 * 设置校验策略。
 *
 * @param mode - `throw`（开发默认）：直接抛 {@link TemplateContractError}；
 *   `warn`（打包版）：同一个问题只 `console.warn` 一次，不打断页面
 */
export function configureTemplateChecks(mode: 'throw' | 'warn'): void {
  violationMode = mode
}

/**
 * 报告一次契约违规。
 *
 * @param message - 说明哪里不合法
 * @throws {TemplateContractError} 当策略为 `throw` 时
 */
function violate(message: string): void {
  if (violationMode === 'throw') throw new TemplateContractError(message)
  if (warned.has(message)) return
  warned.add(message)
  console.warn(`[nide/ui] 模板契约违规：${message}`)
}

/**
 * 判断一个组件是不是模板（带元数据）。
 *
 * @param type - React 元素的 `type`
 * @returns 带模板元数据时为 `true`
 */
export function isTemplateComponent(type: unknown): type is TemplateComponent {
  return (
    typeof type === 'function' &&
    (type as { [TEMPLATE_META_KEY]?: unknown })[TEMPLATE_META_KEY] !== undefined
  )
}

/**
 * 读模板元数据。
 *
 * @param type - React 元素的 `type`
 * @returns 元数据；不是模板时返回 `undefined`
 */
export function templateMetaOf(type: unknown): TemplateMeta | undefined {
  return isTemplateComponent(type)
    ? (type as unknown as { [TEMPLATE_META_KEY]: TemplateMeta })[TEMPLATE_META_KEY]
    : undefined
}

/**
 * 描述一个值，用在错误信息里（`div` / 字符串 / 数字）。
 *
 * @param value - 任意值
 * @returns 简短的、人能读的说明
 */
function describeValue(value: unknown): string {
  if (typeof value === 'string') return `字符串 "${value}"`
  if (typeof value === 'number') return `数字 ${String(value)}`
  if (typeof value === 'object' && value !== null && 'type' in value) {
    const type = (value as { type: unknown }).type
    if (typeof type === 'string') return `原生元素 <${type}>`
    if (typeof type === 'function') return `未包装的组件 ${type.name || '(匿名)'}`
  }
  return typeof value
}

/**
 * 校验一个插槽值是否合法。
 *
 * 合法值：`null` / `false`（空位）或**模板元素**。数组必须逐个校验。
 *
 * @param node - 插槽里放的东西
 * @param where - 出问题时用于定位的说明，例如 `Workbench.nav`
 * @returns 同一个 `node`，便于链式使用
 * @throws {TemplateContractError} 放了非模板内容时（`warn` 策略下只警告）
 */
export function assertSlotContent(node: ReactNode, where: string): ReactNode {
  if (node === null || node === undefined || node === false) return node

  if (Array.isArray(node)) {
    for (const item of node as ReactNode[]) assertSlotContent(item, where)
    return node
  }

  if (!isValidElement(node)) {
    violate(`插槽 ${where} 只接受模板元素，收到的是 ${describeValue(node)}`)
    return node
  }

  if (!isTemplateComponent(node.type)) {
    violate(`插槽 ${where} 里的组件没有模板元数据（用 defineTemplate 包装它）`)
  }
  return node
}

/**
 * 定义一个模板。
 *
 * 返回的组件带着元数据，并会在渲染时做两项检查（都走 {@link configureTemplateChecks}）：
 * - **终态模板**（没声明插槽）收到 `children` 或 `slots` → 违规；
 * - **组合模板**（声明了插槽）没收到 `slots` → 违规。
 *
 * 检查发生在组件内部，而不是调用方，所以插件 bundle 也绕不过去。
 *
 * @param options - 模板名与插槽名
 * @param Component - 真正的实现；收到的 props 里 `slots` 的类型由 `options.slots` 决定
 * @returns 带元数据的模板组件（可放进插槽、可被 `<Slot>` 渲染）
 */
export function defineTemplate<P extends object, K extends string = never>(
  options: TemplateOptions<K>,
  Component: (props: P & TemplateSlotsProp<K>) => ReactElement | null
): TemplateComponent<P & TemplateSlotsProp<K>> {
  const meta: TemplateMeta = {
    name: options.name,
    kind: options.slots && options.slots.length > 0 ? 'combo' : 'final',
    slots: options.slots ?? []
  }

  const Template = (props: P & TemplateSlotsProp<K>): ReactElement | null => {
    const slots = props.slots as Record<string, ReactNode> | undefined

    if (meta.kind === 'final') {
      if (slots !== undefined) violate(`终态模板 ${meta.name} 不声明插槽，却收到了 slots`)
      if (props.children !== undefined) {
        violate(`终态模板 ${meta.name} 不接收 children，内容只能走 props`)
      }
    } else if (slots === undefined) {
      violate(`组合模板 ${meta.name} 必须收到 slots（${meta.slots.join(', ')}）`)
    } else {
      for (const name of meta.slots) {
        if (!(name in slots)) violate(`组合模板 ${meta.name} 缺少必填插槽 ${name}`)
        else assertSlotContent(slots[name], `${meta.name}.${name}`)
      }
    }

    return createElement(Component, props as P & TemplateSlotsProp<K>)
  }

  Object.defineProperty(Template, TEMPLATE_META_KEY, { value: meta })
  ;(Template as unknown as { displayName: string }).displayName = `Template(${meta.name})`

  return Template as TemplateComponent<P & TemplateSlotsProp<K>>
}
