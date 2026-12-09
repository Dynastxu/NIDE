# AGENTS.md — packages/ui

## 硬约束

1. 不碰 `node:` / `electron` / `fs` / `path`。`pnpm lint:imports` 会拦。
2. 不 import `apps`、`sdk`，也不 import 任何能力包（能力包的 client 半可以 import 本包，
   反向会成环）。
3. 不放业务：不解析章节、不读文件、不拼项目路径。要数据就调 `window.hostAPI`。
4. 不放窗口专属状态。判据：**第二个窗口会用到吗？**
5. **组件来源**（ADR 0023）：控件外观用 shadcn/ui 的源码（`components/ui/`），图标用 Lucide。
   不新增第三方组件库依赖；需要新组件时按 shadcn 的结构复制进来。
6. **shadcn 组件不是模板**：`components/ui/*` 是普通 React 组件，不进插槽；要进插槽的控件
   在 `kit/` 包一层 `defineTemplate`。
7. **Tailwind 只作用于 `ui` 自己的组件**：窗口包用模板/类名组合，不要另起一套样式系统。

## 模板（ADR 0006）

- **每个可复用 UI 单元都要 `defineTemplate`**。裸组件（没元数据的函数）只能作为能力包
  的内部实现，不能作为插槽的值。
- 终态模板：不声明插槽、不接收 `children`；内容一律走 props（`label` / `text` / `icon`）。
- 组合模板：必须声明插槽；插槽名是公开契约，改名就是破坏性变更。
- 包装（`memo` / `forwardRef` / `lazy`）必须在 `defineTemplate` 内部完成 ——
  元数据挂在全局固定键 `__nideTemplate` 上，外层组件必须带着它。
- 一个插槽放多个模板用数组，不要用 Fragment（Fragment 里的元素没法逐个校验）。
- 校验规则：dev 下不合法就抛；生产降级为一次性 warn，绝不因为校验让页面白屏。

## 插槽与注册表

- 静态装配用 `slots` 属性（编译期检查）；动态装配（插件）用注册表 + 运行期校验。
- 注册的东西也必须是模板；`register` 时校验元数据。
- 声明方（窗口 / 组合模板）负责起名与定类型；实现方只注册，不改声明。
- 注册一律包在可撤销的 effect 里，保证卸载时干净。

## 控件

- 新控件先看 `src/kit/` 里有没有能改的；不要再引一个 UI 库。
- 颜色只用主题令牌（`--nide-*`），不写死十六进制。
- 控件不带业务文案：文字由调用方传，词条从 `t()` 取。

## 检查

```bash
pnpm vitest run packages/ui
pnpm typecheck
```

