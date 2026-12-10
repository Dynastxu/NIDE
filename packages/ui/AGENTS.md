# AGENTS.md — packages/ui

1. 不碰 `node:` / `electron` / `fs` / `path`。`pnpm lint:imports` 会拦。
2. 不 import `apps`、`sdk`，也不 import 任何能力包；不 import `@nide/ui-contracts` 的实现之外的东西
   （contracts 只依赖 react，方向不能反过来）。
3. 不放业务：不解析章节、不读文件、不拼项目路径。要数据就调 `window.hostAPI`。
4. 不放窗口专属状态。判据：**第二个窗口会用到吗？**
5. **组件来源**（ADR 0023）：控件外观用 shadcn/ui 的 base 风格源码（`components/ui/`），
   图标用 Lucide。不新增第三方组件库依赖；需要新组件时按 shadcn 的结构复制进来。
6. **shadcn 组件不是模板**：`components/ui/*` 是普通 React 组件，不进插槽；要进插槽的控件
   在 `kit/` 包一层 `defineTemplate`（从 `@nide/ui-contracts` 导入）。
7. **Tailwind 只作用于 `ui` 自己的组件**：窗口包用模板/类名组合，不要另起一套样式系统。
8. **接口不在本包**（ADR 0025）：`defineTemplate` / `defineInterface` / 布局接口 / 注册表
   都在 `@nide/ui-contracts`。本包只写实现；要加新接口，去 contracts 包加。
