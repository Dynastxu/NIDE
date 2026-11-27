# ADR 0014 — 装配砍成两层：生成的清单 + 用户覆盖

- 状态：已采纳（取代 [0003](0003-assembly.md) 的 host 三层 patch 部分）
- 日期：2026-11-27

## 背景

0003 照 DSH 抄了三层 patch：bundle → `cordis.yml` → `cordis.patch.yml`。但那是为
**多 profile**（web / cli / headless / acp / sdk）设计的：一层给产品默认、一层给
profile 自己、一层给用户。

NIDE 只有一个前端（Electron desktop），于是第二层——profile 自己的 `cordis.yml`——
**永远是空的**，它存在的唯一理由变成了"以后可能加 cli"。

同时，[ADR 0013](0013-toolchain-alignment.md) 里已经确认：`plugin-loader` / `include`
是 DSH 改动最重、最贴产品的两个包（V11/V14/V22/V23/V25/V26/V27）。为一个永远为空的
层去引它们，不划算。

装配本身仍然必要 —— 必要性来自**第三方插件**（运行时才出现，不可能写进代码），
不来自多前端。

## 选项

1. **保持三层 + loader/include**：与 DSH 一致；代价是多两个依赖、多一套 YAML/patch 语法、
   多一个永远为空的层。
2. **两层：生成的清单 + 用户覆盖**：内置清单由包元数据生成；用户只能禁用/配置；
   自己 mount（约 30 行），不引 loader。
3. **无清单**：代码里一行行 `await ctx.plugin(...)`。最简单；但第三方插件装不进来，
   禁用也只能改代码。

## 结论

选 **2**。

- **内置清单**：能力包在 `package.json` 里声明宿主入口
  （`"nide": { "host": "./src/host/index.ts" }`），`pnpm gen:host-rows` 扫成
  `rows.generated.ts`（提交进仓库，CI 校验最新）。行的形状是 `{ id, entry, config? }`，
  `entry` 是包名 + 子路径（`@nide/project/host`），不是绝对路径。
- **用户覆盖**：`<userData>/plugins.json`，只有两件事 —— `disabled: string[]` 与
  `config: Record<string, unknown>`。**不能新增内置项**；第三方插件的行由 `plugins`
  能力在运行时追加（M4）。
- **装配**：bootstrap 读清单 → 合并用户覆盖 → 逐条 `await import(entry)` →
  `await ctx.plugin(module.default, config)`。启动顺序仍由 `inject` 决定。

于是 `packages/bundle/`、`profiles/` 目录、`cordis.patch.yml`、`js-yaml` 依赖全部消失。
`NIDE_HOME` 只剩 `user-data/` 与 `logs/`。

## 后果

- **加一个宿主能力 = 加包 + 声明 `nide.host` + 跑一次生成器**，不改装配代码。
- `pnpm host:dump` 打印的是"生成 + 合并"之后的最终行。
- 两条树的装配从此**同构**：都从包元数据生成清单，都是逐条 `ctx.plugin`。
- 失去的是：运行时可重排的插件树、HMR 的 host 半、group 嵌套。这三样等真需要时再引
  loader —— 届时行形状 `{ id, entry, config }` 与它的 entry 兼容，不用改数据。
- 与 ADR 0005 一致：只有一条 mount 代码路径，没有"新旧两套装配"。

## 何时重看

- 真的出现第二个前端（cli / headless / acp）→ 需要多 profile，回到三层并引 loader。
- 需要运行时增删条目、热替换 host 插件、或 group 嵌套 → 引
  `@deepseek-ai/cordis-plugin-loader`，先按 ADR 0013 的耦合面核对一遍。
