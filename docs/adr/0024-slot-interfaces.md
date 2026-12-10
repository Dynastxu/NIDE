# ADR 0024 — 插槽即接口（Java 式），模板必须实现接口才能插入

- 状态：已采纳
- 日期：2026-12-10

## 背景

原来的插槽只是字符串名字：`defineTemplate({ name: 'SidebarLayout', slots: ['nav', 'main'] })`。
运行期只能校验"插槽里放的是不是模板"，校验不了"这个模板是不是该插槽要的那种"：

1. 第三方替换 `SidebarLayout` 时，只要是个模板就能塞进去——少一个 `main` 插槽也没人发现；
2. 插槽名散落在各模板里，没有地方能回答"这个插槽到底接受什么"；
3. "替换模板必须提供默认模板的全部插槽"无法用代码表达。

## 结论

**接口 = 插槽签名表**，照 Java 的做法：

```ts
// 接口：要实现我，必须提供这些插槽；每个插槽声明它接受什么接口
export const SIDEBAR_LAYOUT_INTERFACE = defineInterface('layout.sidebar', {
  nav: CONTENT,
  main: CONTENT
})

// 模板 implements 接口；插槽集合由接口推导，不另写
export const SidebarLayout = defineTemplate<
  SidebarLayoutProps,
  [typeof SIDEBAR_LAYOUT_INTERFACE]
>({ name: 'SidebarLayout', implements: [SIDEBAR_LAYOUT_INTERFACE] }, (props) => …)
```

三条规则：

1. **接口是签名表**：键 = 插槽名，值 = 该插槽接受的接口（`CONTENT` = 任意模板）。
2. **模板 `implements` 接口**：插槽集合与 `props.slots` 的类型都由接口推导——"实现了接口"
   是构造上必然，不是一句声明。
3. **插入按接口校验**：渲染插槽内容时，子模板的 `interfaces` 必须包含插槽要求的接口；
   dev 抛 `TemplateContractError`，生产只 warn 一次（沿用 ADR 0006 的策略）。

所有模板隐式实现 `content`（任何模板都能当内容放下）；组合模板要显式实现自己的布局接口。

## 类型层

`SlotKeys<I>` 从接口数组推导出插槽键的联合，`props.slots` 的类型随之确定；插槽值仍统一为
`SlotContent`。接口校验本身在**运行期**做：插件 bundle 里没有我们的类型，只有把接口名写进
元数据，跨 bundle 才能校验。

## 后果

- `defineTemplate` 不再接收 `slots: string[]`；改为 `implements: [接口]`。
- `SidebarLayout` / `TitleBar` 已迁移；叶子模板自动实现 `content`，不用改。
- 同一模板实现的两个接口若对同一插槽要求不同接口，定义时就报错（不会静默取其一）。
- 替换模板 = 实现同一个接口。`templateOverrides` 注册表还没接线，但校验所需的元数据
  （`interfaces` + `slots`）已经就位。

## 何时重看

- 需要"插槽接受一组接口之一"（union）时，把 `accepts` 扩成数组，校验改成"任一命中"。
- 需要类型层校验时，可给 `SlotInterface` 加泛型参数；跨 bundle 仍只能靠元数据。
- 需要默认实现（Java 的 default method）时，再评估是否给接口加"可选插槽"。
