/**
 * 插槽接口（ADR 0024 修订）：像 Java 接口一样，接口是**签名表**。
 *
 * - 接口声明"要实现我，必须提供哪些插槽、每个插槽接受什么接口"；
 * - 模板 `implements` 接口后，它的插槽**由接口推导**，不自己另写；
 * - 插入时按接口校验：槽位要求的接口，子模板必须 `implements`。
 *
 * 这样"实现了接口"不是一句声明，而是构造上必然：插槽集合来自接口本身。
 */

/** 插槽签名：键 = 插槽名，值 = 该插槽接受的接口。 */
export type SlotSpec = Record<string, SlotInterface>

/**
 * 插槽接口。
 *
 * 泛型参数保留签名表的具体形状，`defineTemplate` 靠它推导 `props.slots` 的键。
 */
export interface SlotInterface<S extends SlotSpec = SlotSpec> {
  /** 接口名，报错与文档里用 */
  readonly name: string
  /** 插槽签名表 */
  readonly spec: S
}

/**
 * 定义一个插槽接口。
 *
 * @param name - 接口名，例如 `layout.sidebar`
 * @param spec - 插槽签名表；叶子/内容接口传空对象
 * @returns 接口对象
 */
export function defineInterface<const S extends SlotSpec>(name: string, spec: S): SlotInterface<S> {
  return { name, spec }
}

/**
 * 通用接口：任何模板都隐式实现它。
 *
 * 插槽签名写成 `nav: CONTENT` 表示"这个插槽接受任意模板"。
 */
export const CONTENT: SlotInterface<Record<never, never>> = defineInterface('content', {})

/** 从接口数组取出所有插槽键（分布式展开，union 不会退化成 never）。 */
export type SlotKeys<I extends readonly SlotInterface[]> = KeysOfSpec<I[number]['spec']>

/** 辅助：`keyof` 对 union 是交集，这里逐项展开。 */
type KeysOfSpec<S> = S extends SlotSpec ? keyof S : never
