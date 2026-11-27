# ADR 0013 — 工具链版本与 DSH 对齐（Electron 44.7 / 用 DSH 发行的 cordis）

- 状态：已采纳
- 日期：2026-11-27

## 背景

两个实测到的问题，都指向“别自作主张选版本”：

1. **Electron 45 的 HMR 不可用**（本项目实测）。能用的、最接近的版本是 DSH desktop 用的
   `^44.7.0`。
2. **Cordis 上游的 rc 版本会移除 API**：`4.0.0-rc.13` 移除了 `Service.resolveConfig`，
   导致依赖它的插件（例如 `@cordisjs/plugin-server@1.7.0`）启动即抛。我们如果直接用
   上游 `cordis`，就跟着这条 rc 曲线走。

DSH 的做法是：把 **9 个基础包源码内联**（`vendor/`：cosmokit、schemastery、cordis、
loader、include、group、timer、hmr、logger-console），改到 `@deepseek-ai` scope，
并**发布到 npm**（`@deepseek-ai/cordis` 的 latest 是 4.1.0，public）。`vendor/README.md`
写明目的：让 harness 完全拥有框架层（可审计、可打补丁、可钉版本），并给每个偏离上游的
改动编号（V1–V27）。

## 选项

1. **用上游 npm `cordis`**（旧实现用的 `4.0.0-rc.12`）：最“正统”；代价是没有 DSH 的
   本地修复（如 V6 fiber 生命周期加固、V22 volatile config、V26 上游 PR 回移），
   而且 rc 曲线随时可能再移除 API。
2. **自己 vendor 一份**：完全可控；代价是维护一个 fork + 同步流程，对单人项目过重。
3. **用 DSH 发布的 `@deepseek-ai/cordis`**：拿到同一份修复，零维护；代价是依赖 DSH 的
   发布节奏，import 路径与网上教程不同。

## 结论

- **Electron 锁在 44.x 线**（当前声明 `^44.11.6`；DSH 声明 `^44.7.0`，同一条线）。
  不升 45，直到 HMR 在 45 上可用。升级时只允许 44.x 内的补丁/次版本。
- **Cordis 用 `@deepseek-ai/cordis@4.1.0`**（选项 3）。
- **loader / include 不进 M0**：它们是 DSH 改动最重的两个包
  （V11/V14/V22/V23/V25/V26/V27），而我们的装配只有一层清单（ADR 0014）。将来若引入，
  先按 `vendor/README.md` 的 V 日志核对一遍我们用到的语义。
- **不 vendor**。

## 后果

- import 路径是 `@deepseek-ai/cordis`，不是 `cordis`；文档与示例要按这个写。
- 我们与 DSH 共享同一套运行时行为，遇到问题可以对照他们的源码与笔记（`vendor/README.md`
  的 V 编号就是排障索引）。
- 升级策略：跟 DSH 的 minor，不跟上游 rc。升级要单独一个 PR，并跑一次
  `host:smoke` + 一次真机冒烟。
- 如果 DSH 停更或落后上游一个 minor 以上，再评估“自己 vendor”或“回上游”。

## 何时重看

- Electron 45+ 的 HMR 修好 → 可以升级（先在一个分支验证 HMR，再改这条 ADR）。
- 我们需要 Cordis 上游的新特性而 DSH 版本还没有 → 评估 vendor（那时要抄 `vendor/README.md`
  的“本地改动日志”做法，而不是只抄代码）。
