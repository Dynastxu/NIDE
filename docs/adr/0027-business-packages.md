# ADR 0027 — 包按业务重组：welcome / settings / workbench

- 状态：已采纳
- 日期：2026-12-10
- 关联：ADR 0009（一包一能力）、ADR 0024（插槽接口）、ADR 0025（契约与实现拆包）

## 背景

原来每扇窗一个包：`window-welcome` / `window-settings` / `window-project` / `window-error`。
这会把"界面形态"当成能力：一个业务（欢迎）的窗口、插槽树、模板实现被拆在三处，
加一个业务就要新建一个窗口包，而它的业务逻辑往往已经在别的能力包里。

## 结论

1. **包按业务分，窗口是业务包的一面**：
   - `@nide/welcome`：欢迎业务的窗口（`window-welcome`）+ 插槽树 + 默认模板；
   - `@nide/settings`：设置业务的窗口（`window-settings`）+ 页面；
   - `@nide/workbench`：工作台业务，只提供**七视图定义**（`WORKBENCH_INTERFACE`）与默认布局，
     具体内容由其他能力包贡献；
   - `@nide/window-error` **保留独立包**：它必须在所有能力都坏掉时仍能显示，不能依赖业务包。
2. **窗口 id 不变**（仍是 `window-*` 前缀，协议层不动）：包名与包的内容变了，`--nide-window=`
   与 roster 的 `windowTypes` 都不受影响。
3. **接口在契约层**：窗口/区域接口（`WORKBENCH_INTERFACE` 等）定义在 `@nide/ui-contracts`；
   业务包只提供"模板插槽树 + 默认实现"。装配时由接口层决定用默认还是替换（ADR 0026）。
4. **七视图是契约、摆放是自由**：`WORKBENCH_INTERFACE` 规定七个区域（explorer / editor /
   outline / clues / git / search / status）；默认布局怎么摆由工作台包决定；第三方 UI 包实现
   同一接口即可替换摆放，但七个区域必须在。

## 后果

- 三个包改名/重组，引用（tsconfig、vitest、electron-vite、rows、roster、文档）随同更新。
- 一个业务包可以同时有 host 半与 client 半（AGENTS 规则 1 允许）。
- `workbench` 不依赖任何业务能力包；git / editor 等后续往它的七视图贡献内容。
- 贡献点注册表（`ctx.ui.contribute`）尚未实现；当前七视图显示占位。

## 何时重看

- 贡献点注册表落地后，评估"业务包是否需要独立于窗口存在"。
- 出现第二个工作台形态（比如专注模式）时，评估 `workbench` 是否需要拆出布局变体。
