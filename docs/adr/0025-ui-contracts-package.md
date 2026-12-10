# ADR 0025 — UI 契约与默认实现拆成两个包

- 状态：已采纳
- 日期：2026-12-10

## 背景

`packages/ui` 同时承担两件事：

1. **契约**：`defineTemplate` / `defineInterface`、插槽校验、窗口视图注册表、标题栏动作注册表；
2. **默认实现**：shadcn 组件、`TitleBar` / `SidebarLayout`、主题与样式。

它们的变化频率和依赖面完全不同：契约是稳定的 ABI，第三方 UI 包必须能只依赖它；实现要
跟着 shadcn 风格走，还会引入组件库依赖。放在一个包里，第三方要"只拿契约"就得把整套
shadcn/Tailwind 依赖吃进去；替换默认实现时也分不清"哪些是契约、哪些是我的自由"。

## 结论

拆成两个包：

| 包 | 内容 | 依赖 |
| --- | --- | --- |
| `@nide/ui-contracts` | 模板/插槽接口与校验、`Slot`/`SlotProvider`、内置布局接口、窗口视图与标题栏动作注册表 | 只有 `react` |
| `@nide/ui` | 默认实现：shadcn base 组件、`TitleBar` / `SidebarLayout` / `SidebarNav` / `Button` / `Input`、主题与样式 | contracts + shadcn 相关 |

依赖方向单向：`ui → ui-contracts`。窗口包与 apps 同时依赖两者：契约从 contracts 拿，
默认实现从 ui 拿。

## 替换规则（接 ADR 0024）

第三方 UI 包替换默认实现时：

1. 只依赖 `@nide/ui-contracts` 即可实现接口；
2. 要能放进某个插槽，必须 `implements` 该插槽要求的接口（接口名比较，运行期校验）；
3. 替换 `SidebarLayout` 这类默认模板时，必须 `implements: [SIDEBAR_LAYOUT_INTERFACE]`——
   插槽集合由接口推导，少一个都编不过。

## 后果

- 包数 +1（34 个）。
- `ui` 的 `index.ts` 不再导出任何契约；`windowViews` / `titleBarActions` / `defineTemplate`
  的 import 路径改为 `@nide/ui-contracts`。
- `ui` 的 README / AGENTS 只描述实现；契约的规则写在新包的 README / AGENTS。
- 主题与样式仍留在 `ui`（它们属于默认实现），将来 `tokens` 能力落地时只替换变量值。

## 何时重看

- 出现第二个 UI 实现包（比如第三方皮肤）时，评估是否把"默认实现"再拆成多个可替换包。
- 主题从 `ui` 移到独立 `theme` 包时，重新划分三者边界。
