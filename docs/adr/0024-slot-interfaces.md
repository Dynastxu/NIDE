# ADR 0024 — 插槽即接口，模板必须实现接口才能插入

- 状态：已采纳
- 日期：2026-12-10

## 背景

原来的插槽只是字符串名字：`defineTemplate({ name: 'SidebarLayout', slots: ['nav', 'main'] })`。
运行期只能校验"插槽里放的是不是模板"，校验不了"这个模板是不是该插槽要的那种"。带来的问题：

1. 第三方替换 `SidebarLayout` 时，只要是个模板就能塞进去——少一个 `main` 插槽也没人发现，
   页面直接缺一块；
2. 插槽名散落在各模板里，没有地方能回答"这个插槽到底接受什么"；
3. 上一轮讨论的"替换模板必须提供默认模板的全部插槽"无法用代码表达。

## 结论

**插槽从字符串升级为接口**：

```ts
export interface SlotInterface<K extends string = string> {
  readonly name: string     // 'layout.sidebar'
  readonly slots: readonly K[]  // ['nav', 'main']
}

export const SIDEBAR_LAYOUT_INTERFACE = defineInterface('layout.sidebar', ['nav', 'main'])
```

- **模板声明实现的接口**：`defineTemplate({ name, implements: [SIDEBAR_LAYOUT_INTERFACE] })`；
  组合模板必须声明自己的布局接口，替换它的人才"知道"要提供哪些插槽。
- **插槽声明它要求的接口**：`slots: { nav: CONTENT, main: CONTENT }`，值是接口；
  `CONTENT` 表示"任意模板"。
- **插入即校验**：渲染插槽内容时检查子模板的 `interfaces` 是否包含插槽要求的接口；
  dev 抛 `TemplateContractError`，生产只 warn 一次（沿用 ADR 0006 的策略）。
- **所有模板隐式实现 `content`**：任何模板都可以作为内容被放下；组合模板仍然要显式
  声明自己的布局接口。

## 类型层

`SlotContent` 仍然是"模板元素"，接口校验在运行期做。原因：接口名是运行期数据（插件的
bundle 里没有我们的类型），只有把接口名写进元数据，跨 bundle 才能校验。

## 后果

- `defineTemplate` 的 `slots` 参数从 `readonly string[]` 变成"插槽名 → 接口"的映射；
  现有模板（`SidebarLayout` / `TitleBar`）改成 `implements` + 接口映射。
- 替换模板 = 实现同一个接口；这一步还没接线（等 `templateOverrides` 注册表），但校验
  所需的元数据已经就位。
- 插槽名仍然是公开契约（AGENTS 已有）；接口名同样公开，改名是破坏性变更。

## 何时重看

- 需要"插槽接受一组接口之一"（union）时，把 `accepts` 扩成数组，并在校验里改成"任一命中"。
- 需要类型层校验时，可以给 `SlotInterface` 加泛型参数，但跨 bundle 仍然只能靠元数据。
- 出现 `templateOverrides` 需求时，注册时用同样的 `interfaces` 做超集校验。
