# AGENTS.md — packages/ui-contracts

1. **这里只放接口与机制，不放实现。** 出现具体组件（按钮、卡片、布局外观）就说明放错了包，
   应该去 `@nide/ui`。
2. **接口名是公开契约。** `layout.sidebar`、`titlebar` 改名是破坏性变更；插槽名同理。
3. **校验策略不变**（ADR 0006）：dev 抛 `TemplateContractError`，生产只 warn 一次；
   任何校验都不得让页面白屏。
4. **跨 bundle 只认字符串键与元数据**（`__nideTemplate`、接口名），不要用 Symbol 或 instanceof。
5. 依赖只有 `react`；不 import `@nide/ui`（会成环），不碰 `node:` / `electron`。
6. 默认实现的替换规则见 ADR 0024 / 0025：替换 = `implements` 同一接口。
