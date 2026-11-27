# ADR 0011 — 分组目录：深度不限，但每层都要有理由

- 状态：已采纳（[0012](0012-variant-axes.md) 在此基础上加了 `service/` 保留段）
- 日期：2026-11-27

## 背景

"包必须平铺"不是必须的：pnpm workspace 用 `packages/**` 就能容纳任意深度，门禁也能按
"最近的祖先 `package.json`"判定文件归属。

真正的风险不是层数，而是**分组没有理由**：旧仓库的目录分组是按"哪次迁移搬了谁"形成的，
于是没人能预测一个新包该放哪。所以要限制的是**分组的理由**，不是深度。

## 结论

深度不限，三条规则：

1. **目录是不是包，只看有没有 `package.json`。** 没有它的目录只是"架子"，不参与装配、
   不参与门禁的包归属。文件属于**最近的祖先包**（与 Node 解析模型一致）。
2. **容器放在保留段 `service/` 里。** 组目录本身不带 `package.json`；容器包是
   `packages/<组>/service`，包名 = `@nide/<组>`（`service` 是唯一允许"名字不等于路径后缀"
   的保留段，规则可检查）。子包名照常由路径推导：`packages/i18n/zh-cn` →
   `@nide/i18n-zh-cn`。
3. **分组只能按"种类"分，不能按"历史"分。** 合法理由只有两种：
   - 同一种包的**变体**（语言、主题、密度、Provider）；
   - 同一子系统的**实现**（`storage/json`、`storage/sqlite`）。
   不合法："这次迁移搬过来的"、"目录太长想收一下"、"按团队分"。

## 目录

```
packages/i18n/            ← 架子（没有 package.json）
  service/                @nide/i18n        容器：ctx.i18n
  zh-cn/                  @nide/i18n-zh-cn  变体：locale.json（中文是真相源）
  en-us/                  @nide/i18n-en-us
packages/theme/
  service/                @nide/theme       容器：ctx.theme（原 appearance）
  dark/                   @nide/theme-dark
  light/                  @nide/theme-light
packages/metrics/
  service/                @nide/metrics     容器：ctx.metrics
  compact/                @nide/metrics-compact
  comfortable/            @nide/metrics-comfortable
```

变体也是插件（只是数据）：`apply` 里往对应 service 注册自己。所以"加一种语言"与
"加一个能力"是同一条路：加包 + 清单一行。

## 后果

- workspace 一条 glob：`packages/**`（pnpm 跳过没有 `package.json` 的目录与 `node_modules`）。
- 门禁的包归属 = 最近的祖先 `package.json`，因此任意深度都成立；包名必须能由路径推导，
  `service/` 段单独处理。
- 容器包只提供 ctx 名字，不含变体 —— 这条由 `lint:packages` 检查（有子包的包必须在
  `description` 里声明它提供哪个 ctx）。

## 何时重看

- 变体超过 10 个、每个只有几十行数据 → 合成"一个容器包 + 生成的多文件清单"，新写 ADR。
- 出现"变体也需要代码"（某种语言要断词、某种主题要派生颜色）→ 按普通能力对待。
- 有人开始按"历史"分组 → 先改这条 ADR 的理由，再动目录；门禁应该拒绝新增分组。
