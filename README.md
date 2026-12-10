# NIDE

小说工程化 IDE。Electron + React + Cordis。

> **状态：重写中（rewrite 分支）。当前分支上只有文档，没有代码。**
>
> - 文档：已定稿（本文件、[DESIGN.md](DESIGN.md)、[AGENTS.md](AGENTS.md)、[docs/](docs/README.md)）。
> - 代码：**全部撤掉了**。工程脚手架（`package.json`、tsconfig、门禁脚本、各包 `src/`）
>   在 [M0](docs/ROADMAP.md) 按文档建立，不再提前写。
> - 旧实现：在 `main` 与 `origin/main` 上，一行没丢。
>
> 重建顺序见 [docs/ROADMAP.md](docs/ROADMAP.md)；为什么重来见 [AGENTS.md](AGENTS.md#旧实现)。

## 快速开始（M0 之后才可用）

下面这些命令定义的是**工程建好之后必须存在**的入口；现在它们还跑不了，因为仓库里
只有文档。

```bash
pnpm install
pnpm dev        # 起 Electron：主进程 + host 进程 + 渲染进程
pnpm check      # typecheck + lint + lint:imports + lint:docs + format:check + test
```

要求 Node ≥ 24、pnpm ≥ 12。

## 目标结构（M0 起逐步建立）

```
apps/
  desktop/          bootstrap：三个进程的入口、Electron 适配、两棵树的装配
packages/           一个包 = 一个能力 = 每个进程最多一个插件（ADR 0009）
  core/             库：跨进程形状 + 领域纯规则（零依赖）
  host/             库：宿主运行时（环境路径 + RPC 注册表，ctx.host）
  fs/               库：文件读写（读 JSON、原子写、建目录、追加行）
  yaml/             库：YAML 解析与序列化（yaml 库的薄封装）
  ui/               库：模板与插槽契约、stores、渲染器
  sdk/              库：客户端桥（调宿主方法，内置与第三方共用）
  project/ content/ config/ secrets/ plugin-backend/   宿主能力（只跑在 host）
  preferences/                                       用户级偏好（语言/主题/密度/日志级别）
  i18n/   theme/   metrics/                          三个变体轴（ADR 0012）
    service/                                         容器：ctx.i18n / ctx.theme / ctx.metrics
    zh-cn/ en-us/   dark/ light/   compact/ comfortable/    变体（各自成包）
  log/                                               日志：控制台 + 文件 + 渲染进程转发
  ai-provider/ agent/                                供应商（唯一持有密钥） / 对话循环
  git/ plugins/                                      双半能力：host 半 + client 半
  windows/                                            窗口注册表 + 启动规则 + 错误窗口（ADR 0018 / 0028）
  welcome/ settings/ workbench/                        业务包：窗口 + 插槽树 + 默认模板
  editor/ explorer/                                   功能（client 插件）
docs/
  README.md         文档地图：哪份文件回答哪类问题
  PACKAGES.md       33 个包各自干什么、提供什么、删了会怎样
  ROADMAP.md        重建顺序（M0–M7）
  adr/              决定记录：为什么是这样
  <包>/test/         每个包自己的测试（host 单元用 .ts，client 单元用 .tsx）
```

**33 个包 + 1 个应用，每个包一行**：见 [docs/PACKAGES.md](docs/PACKAGES.md)。包多是因为
「一个包 = 一个能力 = 一个插件」；换来的是每个包的存在理由可以机械回答（导出哪个插件、
提供哪个 ctx 名字），而不是靠散文解释。语言 / 主题 / 密度是三个**变体轴**：容器服务 +
各自成包的变体数据。

## 必读文档

| 文档 | 回答的问题 |
| --- | --- |
| [DESIGN.md](DESIGN.md) | 系统现在是怎么组织的：三个进程、33 个包、怎么装配、怎么通信、变体与 token |
| [AGENTS.md](AGENTS.md) | 在这里做事要守什么规矩（人也适用）、有哪些命令 |
| [docs/PACKAGES.md](docs/PACKAGES.md) | 每个包干什么、依赖谁、删了会怎样 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 重建顺序与每个里程碑的验收 |
| [docs/adr/](docs/adr) | 每个结构决定为什么这样，以及什么时候该重看 |

文档地图与"哪份是权威"见 [docs/README.md](docs/README.md)。

## 技术栈

TypeScript 6 · Cordis 4.1（`@deepseek-ai/cordis`，与 DSH 同一份）· Electron 44.x ·
React 19 · Vite 7（electron-vite）· Tailwind 4 · Monaco · Vitest 5 · ESLint 10 ·
Prettier 3 · pnpm 12

Electron 与 Cordis 的版本选择见 [ADR 0013](docs/adr/0013-toolchain-alignment.md)：
45 的 HMR 不可用；Cordis 用 DSH 发行的版本，因为它带了一批上游没有的修复。

技术栈是唯一整体继承旧实现的选择，因为换栈与这次要解决的问题无关。**架构不继承**：
包怎么切、装配怎么做、UI 怎么组合，全部按 [docs/adr](docs/adr) 重新定。

## 许可

AGPL-3.0
















