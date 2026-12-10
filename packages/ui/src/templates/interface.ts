/**
 * 插槽接口：插槽从"名字"升级成"接口"（ADR 0024）。
 *
 * 一个接口 = 一组插槽名。模板要能被放进某类插槽，必须**声明实现了这个接口**；
 * 声明方式见 `defineTemplate` 的 `implements`。
 *
 * 为什么要有接口：插槽名只是字符串，谁都能往插槽里塞一个"长得像"的模板；接口把
 * "这个插槽接受什么"变成可校验的契约，第三方替换模板时必须实现同一接口。
 */

/** 插槽接口：一组插槽名（叶子模板对应空数组）。 */
export interface SlotInterface<K extends string = string> {
  /** 接口名，报错与文档里用 */
  readonly name: string
  /** 该接口要求的插槽名 */
  readonly slots: readonly K[]
}

/**
 * 定义一个插槽接口。
 *
 * @param name - 接口名，例如 `layout.sidebar`
 * @param slots - 该接口要求的插槽名；叶子模板（无插槽）传空数组
 * @returns 接口对象
 */
export function defineInterface<const K extends string>(
  name: string,
  slots: readonly K[] = []
): SlotInterface<K> {
  return { name, slots }
}

/**
 * 通用接口：任何模板都隐式实现它。
 *
 * 插槽声明成 `CONTENT` 表示"接受任意模板"；组合模板也可以作为内容被放进来。
 */
export const CONTENT = defineInterface('content')
