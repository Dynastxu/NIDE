import {
  isTemplateComponent,
  TemplateContractError,
  type TemplateComponent
} from '../templates/index.ts'

/**
 * 插槽注册表：**动态装配**用（插件在运行时把自己的界面插进宿主）。
 *
 * 窗口与模板之间的**静态装配**不走这里，直接用 `slots` 属性（编译期检查）。
 * 两条路的分工见 ADR 0006。
 */

/** 插槽种类。 */
export type SlotKind = 'single' | 'keyed' | 'list'

/** 一条插槽声明。 */
export interface SlotDeclaration {
  /** 插槽名，点号分层（`main.leftTop`、`view.host.git`） */
  name: string
  /** 种类 */
  kind: SlotKind
}

/** 注册表里的一个占位者。 */
export interface SlotOccupant {
  /** keyed / list 的键；single 为 `undefined` */
  readonly key?: string
  /** 模板组件（注册时已校验过元数据） */
  readonly component: TemplateComponent
}

interface SlotState {
  declaration: SlotDeclaration
  occupants: SlotOccupant[]
}

/**
 * 插槽注册表。
 *
 * 声明方（窗口或组合模板）负责起名与定种类；实现方只注册。注册与撤销都用返回值完成，
 * 不依赖调用方记得清理。
 */
export class SlotRegistry {
  readonly #slots = new Map<string, SlotState>()
  readonly #listeners = new Map<string, Set<() => void>>()

  /**
   * 声明一个插槽。
   *
   * @param name - 插槽名
   * @param kind - 种类，默认 `single`
   * @throws {TemplateContractError} 同名插槽已按别的种类声明时（拆包时的典型事故）
   */
  declare(name: string, kind: SlotKind = 'single'): void {
    const existing = this.#slots.get(name)
    if (existing) {
      if (existing.declaration.kind !== kind) {
        throw new TemplateContractError(
          `插槽 ${name} 已声明为 ${existing.declaration.kind}，不能再声明为 ${kind}`
        )
      }
      return
    }
    this.#slots.set(name, { declaration: { name, kind }, occupants: [] })
  }

  /**
   * 往插槽里注册一个模板。
   *
   * @param name - 插槽名，必须已声明
   * @param component - 模板组件（必须是 `defineTemplate` 的产物）
   * @param key - keyed / list 必填；same key 会覆盖上一个
   * @returns 撤销函数；调用后该占位者从插槽里消失
   * @throws {TemplateContractError} 未声明、缺 key、或组件没有模板元数据
   */
  register(name: string, component: TemplateComponent, key?: string): () => void {
    const state = this.#slots.get(name)
    if (!state) throw new TemplateContractError(`插槽 ${name} 还没有声明`)
    if (!isTemplateComponent(component)) {
      throw new TemplateContractError(`插槽 ${name} 只接受模板组件，收到的是未包装的组件`)
    }
    if (state.declaration.kind !== 'single' && key === undefined) {
      throw new TemplateContractError(`插槽 ${name} 是 ${state.declaration.kind}，注册时必须带 key`)
    }

    const occupant: SlotOccupant = { key, component }
    const index = key === undefined ? -1 : state.occupants.findIndex((item) => item.key === key)
    const next = [...state.occupants]
    if (index >= 0) next[index] = occupant
    else next.push(occupant)
    state.occupants = next
    this.#emit(name)

    return () => {
      state.occupants = state.occupants.filter((item) => item !== occupant)
      this.#emit(name)
    }
  }

  /**
   * 读当前占位者（按注册顺序）。
   *
   * @param name - 插槽名
   * @returns 占位者列表；未声明时为空数组（不抛错）
   */
  snapshot(name: string): readonly SlotOccupant[] {
    return this.#slots.get(name)?.occupants ?? []
  }

  /**
   * 订阅某个插槽的变化。
   *
   * @param name - 插槽名
   * @param listener - 变化时调用
   * @returns 取消订阅函数
   */
  subscribe(name: string, listener: () => void): () => void {
    const set = this.#listeners.get(name) ?? new Set<() => void>()
    set.add(listener)
    this.#listeners.set(name, set)
    return () => set.delete(listener)
  }

  /**
   * 某个插槽的占位者数量。
   *
   * @param name - 插槽名
   * @returns 数量；未声明时为 0
   */
  count(name: string): number {
    return this.snapshot(name).length
  }

  /**
   * 所有已声明的插槽名（调试与插件管理页用）。
   *
   * @returns 插槽名列表
   */
  declaredNames(): readonly string[] {
    return [...this.#slots.keys()]
  }

  #emit(name: string): void {
    for (const listener of this.#listeners.get(name) ?? []) listener()
  }
}
