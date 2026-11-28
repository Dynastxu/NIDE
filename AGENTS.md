# AGENTS.md

在这个仓库里做事要守的规矩。**人和 AI 都适用**，AI 没有例外。

先读：[DESIGN.md](DESIGN.md)（系统是什么）→ [docs/PACKAGES.md](docs/PACKAGES.md)（每包干什么）→
[docs/adr](docs/adr)（为什么这样）。改到某个包之前，读那个包的 `AGENTS.md`。

## 六条硬规则

1. **一个包 = 一个能力 = 每个进程最多一个插件。** 包可以有 host 半 + client 半（同一个
   能力的两个进程面），但同一边不许导出第二个插件。库（`core` / `ui` / `sdk`）与
   bootstrap（`apps/desktop`）不是插件。**不要为了"少一个包"把两个能力塞进一个包**，
   也不要为了"多一个包"把一个能力拆成两半（拆之前先写 ADR）。
2. **迁移必须原子。** 建新路的那个 PR 必须删掉旧路。**禁止**下面这种形态：

   ```ts
   // ❌ 两条路并存：下一个人不知道该信哪条
   if (newPath) {
     try { return await newPath() } catch { /* 回落 */ }
   }
   return oldPath()
   ```

   如果一次改不完，就在 ADR 里写清"分几步、每步删什么"，而不是先留一条兜底。
3. **一个 PR 一件事。** 上限：400 行 diff、20 个文件（锁文件、格式、生成物不计）。
   超了就拆。纯删除可以超，但要在描述里说明删的是什么。
4. **结构变更先写 ADR。** 新增/删除/合并包、改依赖方向、改装配方式、换传输方式 ——
   先写一页 `docs/adr/NNNN-<slug>.md`（背景 / 选项 / 结论 / 何时重看），再动手。
   改业务逻辑不需要 ADR。
5. **每个包都有文档。** 每个包（`packages/**`、`apps/<名>`）必须有 `README.md`
   （干什么、边界、入口）+ `package.json` 的 `description`，且在
   [docs/PACKAGES.md](docs/PACKAGES.md) 里有一行（一句话职责、提供什么、**删了会怎样**）。
   只有库与能力包还需要 `AGENTS.md`（包内约束）；**纯数据变体包**（语言 / 主题 / 密度，
   只放 `locale.json` / `tokens.json`）可省 `AGENTS.md` —— 否则就是十份互相抄的空话。
   缺一样，`pnpm lint:docs` 报错。
6. **目录能不能成包，只看 `package.json`；分组必须有理由。** 深度不限，但：组目录是
   "架子"（自己不带 `package.json`）；容器放在保留段 `service/` 里（`packages/i18n/service`
   的包名是 `@nide/i18n`）；子包名由路径推导（`packages/i18n/zh-cn` → `@nide/i18n-zh-cn`）。
   分组只能按"同一种包的变体"或"同一子系统的实现"分，**不能按"哪次迁移搬了谁"或
   "目录太长"分**（ADR 0011）。

## 命令

```bash
pnpm install
pnpm dev              # Electron：主进程 + host + 渲染进程
pnpm host:dev         # 只跑后端（不开窗口），调试服务用
pnpm host:dump        # 打印合并用户覆盖后的最终清单，不启动
pnpm host:smoke       # 起后端后立刻退出
pnpm check            # typecheck + lint + lint:imports + lint:docs + format:check + test
pnpm test             # vitest
pnpm typecheck        # node + web 两个工程
pnpm build            # electron-vite（main / preload / renderer）
```

打包（`build:host`、asar、自动更新）**尚未实现**，见 [docs/ROADMAP.md](docs/ROADMAP.md) 的 M6。
在它落地之前，任何文档与脚本都不许声称能打包。

这些命令**在 M0 建立工程后才存在**；当前分支只有文档，跑不了它们。本文定义的是
工程建好之后必须提供的命令集合。

## 代码约定

- 跨包 import 只用包名：`@nide/core/contracts/window`。host 侧写 `.ts` 后缀
  （NodeNext 需要），前端不写后缀（Vite 解析）。包内文件之间用相对路径。
- 每个包的 `exports` 暴露源码：`"./*": "./src/*"`；依赖写在自己的 `package.json`。
- 类型只在 `core` 里声明；`core` 不许 import 任何包、不许碰 `node:` / `electron` / DOM。
- 服务是 Cordis 插件：`export default { name, inject, apply(ctx) }`，在 `apply` 里
  `ctx.provide('name', value)`。加服务 = 加包 + 声明 `nide.host` + 跑一次生成器，
  不改装配代码。
- **Cordis 依赖面收口**（ADR 0013）：
  - 只有 bootstrap（`apps/desktop/src/host`）可以 `new Context()`；能力包只接收 `ctx`。
  - 能力包可以 `import type { Context }`、可以 `extends Service` —— 这是上游同款 API，
    禁掉只会让人写出更差的替代。
  - **DSH 专有 API 要写理由**：`rawConfig` / `resolveConfig` / `effectiveConfig`、
    `Volatile` / `.volatile()`、loader 的 entry 操作、带 `:` 的 entry id。用到时在文件头
    写一句"为什么必须用它"。
  - **全仓禁止** import `@deepseek-ai/cordis-plugin-*`（loader / include / hmr / group）。
    真需要时先写 ADR，再把禁令范围缩小到"只有 bootstrap 可以"。
- **文案只经 `t()`**，key 是 `<namespace>.<area>.<name>`；namespace 在 `package.json` 的
  `nide.i18n.namespace` 里声明，`common.*` 保留给 `ui`（ADR 0012）。UI 里不许出现中文
  字面量。
- **颜色 / 间距 / 字号只用 token**：`var(--nide-space-sm)` 或 `useToken('space.sm')`，
  不许十六进制、不许 `padding: 8px` 这类魔法数。
- 变体包只放数据（`locale.json` / `tokens.json`）。**内置**变体缺 key 或缺必填 token =
  CI 失败；第三方插件缺东西 = 运行时回落到该轴默认变体并**记一条 warn**，绝不静默
  （ADR 0012 §3）。
- **日志只用 `ctx.log` / `ctx.logger`**，不许直接 `console.*`（唯一例外：bootstrap 在日志
  装好之前的失败路径）。日志里不许打印密钥（ADR 0016）。
- 注释写**为什么**，不写"这行在做什么"。踩过的坑要在注释里留下症状（"不这样会先画一帧
  浅色再跳深色"），否则下一个人会再踩一次。

## 交付节奏

- **一次交付一个包**，顺序：`core` → `ui` → `sdk` → `log` → `host` → `project` → `windows-launcher` →
  `window-project` → `window-error` → `apps/desktop`（M0 的六包一应用，见 ROADMAP）。每次交付说清四件事：
  **加了哪些文件 / 这个包现在能做什么 / 怎么验证 / 还没做什么**。
- 每个包交付时就要**可验证**：`pnpm typecheck` / `pnpm lint` / `pnpm test` 覆盖到它，
  不许攒到最后一起验。
- **不跨包顺手改。** 发现别的包要动，记下来，下一次交付再做。
- 跨包的东西（根 `package.json`、tsconfig、eslint、vitest）只在"第 0 步"一次性建好；
  之后每次交付只碰目标包。

## 文档注释（给人看的）

- **每个导出都要有 JSDoc**：函数、类、类型、常量。函数还要写 `@param` 与 `@returns`。
- 每个 JSDoc 至少回答三件事里的相关项：**做什么**（一句话）、**失败形态**
  （抛错 / 返回 `null` / 返回 `{ ok: false }`）、**副作用**（写盘、发事件、改全局）。
  没有副作用的不用写。
- 反例：`/** 保存文件 */` —— 没写"存到哪、失败怎么表示、会不会触发事件"。
- 门禁：`pnpm lint` 启用 `eslint-plugin-jsdoc`（只要求导出的有 JSDoc），M0 接入。

## 提交与 PR

- 提交信息：`type(scope): 说明`，type ∈ `feat|fix|refactor|docs|test|build|chore`。
- PR 描述必须回答三件事：**改了什么 / 为什么 / 删了什么**。"删了什么"为空时，说明这是一次
  纯增量 —— 结构 PR 不允许纯增量（见规则 2）。
- 一个 PR 里不要混"顺手重构"。看到别的问题记进 issue 或 ADR，不要在同一个 PR 里改。
- 结构 PR 合并前贴 `pnpm check` 的输出。

## 文档更新义务

改动与文档不一致时，**改哪个 PR 就改哪份文档**：

| 改了什么 | 必须同步 |
| --- | --- |
| 包职责、依赖方向、入口 | 该包 README + `docs/PACKAGES.md` + `DESIGN.md` 对应章节 |
| 装配方式（清单 / 生成器 / 用户覆盖） | `DESIGN.md` §4 |
| 决定（结构、传输、工具链） | 新增一条 ADR |
| 命令、门禁 | `AGENTS.md` 命令段 |

## 旧实现（`main` 分支）

重写不是失忆，旧代码是可查的参考实现：

```bash
git show main:packages/host/src/index.ts      # 看某个文件
git checkout main -- packages/host/src        # 只取一个目录回来对照
git log -S "关键字" --oneline                  # 找某个决定是怎么来的
git grep "关键字" main -- packages             # 在旧树里搜
```

搬功能时的顺序：**先在旧代码里找到它的不变量（哪些行为不能变），写进新包的 README，
再写实现。** 直接抄代码会把旧结构一起抄过来。

**旧实现不是设计来源，只是事实来源。** 可以继承的是事实（Electron 三个进程、asar 里的
动态 import 会坏、Monaco 的 NLS 要在求值前设好、Windows 路径的三个边界）；不能继承的是
当时的结构选择（包怎么切、窗口是不是包、有没有兜底）。写 ADR 时如果理由是"旧实现就是
这么做的"，那条 ADR 无效 —— 必须写出选项与代价。

## 禁止

- 禁止在一个 PR 里同时做"搬目录"和"改行为"。搬完再改。
- 禁止新增"暂时保留的旧路径"。要么留旧删新，要么删旧上新。
- 禁止用 `any` / `@ts-expect-error` 绕过类型；确实需要时写清原因，并在同一个 PR 里
  加一条 `// TODO(理由)`。
- 禁止把 `node:` / `electron` 拖进 `core` 与 `ui`。
- 禁止在 `apps/desktop` 里写业务逻辑（读项目文件、解析章节这类事只能在 host）。
- 禁止提交 `out/`、`dist/`、`node_modules`、`.nide-dev/`、`.nide-dist/`。

