# 包清单

**一个包 = 一个能力 = 每个进程最多一个插件**（ADR 0009）。语言 / 主题 / 密度是三个
**变体轴**：容器服务（`service/`）+ 各自成包的变体数据（ADR 0011 / 0012）。库与 bootstrap
不是插件。

**33 个包 + 1 个应用**。M0 起这张表由 `pnpm gen:packages` 从各 `package.json` 生成；
现在手写，因为包还没建。**"删了会怎样"是重点** —— 写不出来，说明这个能力不该存在。

## 库

| 包 | 提供什么 | 删了会怎样 |
| --- | --- | --- |
| `core` | 跨进程形状 + 领域纯规则 + 生成的词条 key 类型 | 三个进程各写一份频道名与解析规则；改一处漏两处，且不报错 |
| `host` | 宿主运行时：环境路径 + RPC 注册表（`ctx.host`） | 每个能力各算一遍路径、各开一条 IPC |
| `fs` | 文件读写：`readJson` / `writeJsonAtomic` / `ensureDir` / `appendLine` | 每个能力各写一遍"写一半崩掉"的落盘代码 |
| `yaml` | YAML 解析与序列化（`yaml` 库的薄封装，带行列位置） | 配置与图鉴各写一套解析，形状迟早漂移 |
| `ui-contracts` | 接口层：模板/插槽接口、运行期校验、窗口视图与标题栏动作注册表；不含任何默认实现 | 第三方 UI 包只能连实现一起依赖，"契约"和"默认长什么样"再次混在一起 |
| `ui` | 默认实现：shadcn base 组件、布局与控件模板、主题与样式 | 每扇窗各写一套控件；"插槽只进模板"这条约束消失 |
| `sdk` | 客户端桥：调宿主方法（内置与第三方共用） | client 代码直接摸 `window.hostAPI`，权限与形状失控 |

## 宿主能力（只跑在 host）

| 包 | 提供什么 | 删了会怎样 |
| --- | --- | --- |
| `project` | `ctx.project`：项目模型与项目结构化内容（`.nide/project.yaml`、当前项目、最近列表；章节 / 卷 / 图鉴 / 线索的扫描、骨架新建与结构校验，ADR 0029）；文本正文读写归 `editor`（ADR 0031） | 窗口不知道开哪扇；项目结构与内容读不了 / 建不了 |
| `config` | `ctx.config`：`.nide/config.yml` | 内容目录无从判断，保存不知道写哪 |
| `secrets` | `ctx.secrets`：密钥仓 | API key 只能明文落盘 |
| `plugin-backend` | 插件后端子进程（fork / 握手 / 调用） | 插件只能有前端，不能在 Node 里干活 |
| `windows` | `ctx.windows`：窗口注册表 + 启动规则（有项目 → `workbench`，否则 `welcome`），并注册错误窗口 | 主进程不知道该开哪扇窗、多大；缺窗口时也没有兜底 |
| `i18n` | 词条机制：按 locale 注册、回落解析、`t()` 与 React 绑定（M0 在渲染进程） | 只有 key，没有词条；切语言失效 |
| `theme` | `ctx.theme`：配色 token 注册表 + 解析（容器，原 `appearance`） | 主题固定在默认值，浅色不可用 |
| `metrics` | `ctx.metrics`：尺度 token 注册表 + 解析（容器） | 间距/尺寸写死在代码里，密度不可切换 |
| `preferences` | `ctx.preferences`：用户级偏好（语言 / 主题 / 密度） | 偏好只能各自散落在三个服务里，settings 没有单一事实源 |

## 变体（数据插件）

| 包 | 提供什么 | 删了会怎样 |
| --- | --- | --- |
| `i18n-zh-cn` | 词条（唯一真相源） | 界面上全是 key |
| `i18n-en-us` | 英文词条 | 只能显示中文 |
| `theme-dark` | 深色配色 token 的值 | 深色不可用 |
| `theme-light` | 浅色配色 token 的值 | 浅色不可用 |
| `metrics-compact` | 紧凑尺度 token 的值 | 不能切紧凑密度 |
| `metrics-comfortable` | 宽松尺度 token 的值 | 不能切宽松密度 |

## 双半（host + client）

| 包 | 提供什么 | 删了会怎样 |
| --- | --- | --- |
| `log` | `ctx.log`：控制台 + 文件 exporter；渲染进程转发主进程写盘 | 只有裸 `console`，用户报障时拿不到日志文件 |
| `ai-provider` | `ctx.aiProvider`：供应商注册表 + 流式请求；**唯一持有密钥**；client 半是供应商设置页 | 没有模型可调；或者密钥被迫散落到 agent 里 |
| `agent` | `ctx.agent`：回合 / 流式消费 / 工具；client 半是对话面板 | 没有对话循环（有 provider 也没人用） |
| `workbench` | host 半注册工作台窗口；client 半是七视图布局（内容由其他包贡献） | 有项目却没地方打开 |
| `welcome` | host 半注册欢迎窗口；client 半是欢迎页（模板插槽树 + 默认实现） | 没有项目时无处可去 |
| `settings` | host 半注册设置窗口；client 半按传入的项目路径显示设置 | 标题栏的"设置"按钮点了没反应 |
| `git` | `ctx.git` + 版本控制 / 提交视图 | 没有版本控制 |
| `plugins` | `ctx.plugins`（清单 / 启停 / 贡献点 / 权限 / 存储）+ 插件管理界面 | 装不上、启不了第三方插件 |

## 客户端（只跑在渲染进程）

| 包 | 提供什么 | 删了会怎样 |
| --- | --- | --- |
| `editor` | 文本编辑器（host + client）：host 的 `editor.read` / `editor.write` 读写当前项目根内文本文件；client 的 `MonacoEditor` / `EditorFileView`（vendored `@nide/monaco`，`vendor/monaco`；本地打包无 CDN）；ADR 0030 / 0031 | 不能打开、编辑、保存文件；主视图没有文本编辑器（得自己重写行号 / 选区 / 撤销栈） |
| `explorer` | 文件树模板 + 该能力的 store | 找不到文件 |

## 应用

| 包 | 提供什么 | 删了会怎样 |
| --- | --- | --- |
| `apps/desktop` | bootstrap：三个进程的入口、两棵树的装配、Electron 适配 | 没有应用；包都在，但没人装它们 |

## 为什么是 33 个

因为"一个能力一个包"，语言/主题/密度是变体包，AI 按"密钥持有者 / 对话循环"拆成两个，
窗口是注册制（注册表与启动器合在 `windows` 包，业务包各自带窗口），宿主运行时与文件/YAML 读写单独成库（ADR 0009 + 0011 + 0012 + 0015 + 0016 + 0018 + 0021 + 0022）。

**换来的是**每个包的存在理由可以机械回答：它导出哪个插件、提供哪个 ctx 名字（或注册
哪份数据）。不再需要散文式的"这个包负责……"。

什么时候会变：

- **合并**：两个"能力"共享一个 ctx 名字、且总是一起发布 → 合成一个包，写 ADR。
- **拆分**：一个包需要导出第二个插件，或 host 半与 client 半的发布节奏要独立 → 写 ADR。
- **变体超过 10 个**（语言/主题/Provider）→ 改成"一个包 + 生成清单"，写 ADR。

## 包元数据约定

每个包的 `package.json` 按住这张表写，`pnpm lint:docs` 会检查其中三项：

| 字段 | 约定 | 谁检查 |
| --- | --- | --- |
| `name` | `@nide/<短名>`；目录名由它推导（`packages/i18n/zh-cn` → `@nide/i18n-zh-cn`，ADR 0011） | `lint:packages`（M1 接） |
| `private` | `true` —— 全部包都不发布 | — |
| `type` | `module` | — |
| `description` | 一句话说明"这是什么" | `lint:docs` |
| `exports` | 至少 `"./*": "./src/*"`；有根入口再加 `"."` | — |
| `nide.host` / `nide.client` | 声明这个包跑在哪个进程（ADR 0014） | `gen:host-rows` / `gen:client-roster` |
| `sideEffects` | **库**（`core` / `ui` / `sdk`）写 `false`；**能力包不写** | 代码评审 |

### `sideEffects` 为什么只给库写

它是给**打包器**的提示：`false` 表示"这个包里的模块只为了用它的导出而被 import，没有可观察的副作用"，
于是打包器可以整块删掉没用到的模块。

- 库满足这个条件：只有类型、常量、纯函数与 React 组件，没有"import 即生效"的东西。
- 能力包**不满足**：它们要么被动态 `import()` 装配（tree-shaking 管不着），要么带样式、
  全局注册或启动副作用。标 `false` 会让打包器删掉这些"看起来没人用"的模块，症状是
  **开发时正常、打包后功能消失**。

哪天库真的需要一个"import 即生效"的文件（不建议），把 `false` 改成数组，只列那个文件：

```json
"sideEffects": ["./src/register.ts", "*.css"]
```

## 不在这张表里的东西

- `rows.generated.ts` / `roster.generated.ts`：装配清单的生成物（ADR 0014），不是包。
- 第三方插件：形状与上表的包完全一样，只是装在 `userData/plugins`，由 `plugins` 能力管理。
- 每个包的 `test/` 目录：不是包，跟着它所在的编译单元（host 用 `.ts`，client 用 `.tsx`）。














