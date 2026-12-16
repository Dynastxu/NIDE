# DESIGN.md — NIDE 架构

> 这份文档描述**目标形态**：系统建成后是什么样。为什么这样、以及什么时候该重看，
> 写在 [docs/adr](docs/adr)；每个包干什么写在 [docs/PACKAGES.md](docs/PACKAGES.md)。
>
> **当前状态**：仓库里只有文档，代码在 [M0](docs/ROADMAP.md) 按本文建立。本文写的是
> 将要实现的结构，不是已实现的现状 —— 两者不一致时以本文为准，改代码去对齐。
>
> 一句话概括：**三个进程、两棵 Cordis 树、一个包一个能力、分组必须有理由。**

## 1. 定位与非目标

NIDE 是小说工程化 IDE：把一本书拆成结构化的工程（章节、伏笔、图鉴、概述、配置），
让编辑器、文件树、AI 助手都建立在同一份项目模型上。

非目标（v1）：

- 不做通用编辑器，不做笔记软件；
- 不做多人协作与云端同步。

**延后、不是不做**：插件沙箱隔离。v1 里第三方插件仍拿完整 Node 权限（安装时明确告知），
但三条缝今天就要留着：插件后端已在独立进程、权限点是数据、插件只能经 `sdk` 调宿主。
见 [ADR 0008](docs/adr/0008-plugin-sandbox-later.md) 与 [ROADMAP](docs/ROADMAP.md) 的 M7。

## 2. 三个进程

| 进程 | 入口 | 能用 `electron` | 能读文件 | 能画界面 |
| --- | --- | --- | --- | --- |
| 主进程（壳） | [apps/desktop/src/main/index.ts](apps/desktop/src/main/index.ts) | ✅ | ✅ | ❌ |
| host（后端） | [apps/desktop/src/host/index.ts](apps/desktop/src/host/index.ts) | ❌ | ✅ | ❌ |
| 渲染进程（前端） | [apps/desktop/src/renderer/src/main.tsx](apps/desktop/src/renderer/src/main.tsx) | ❌ | ❌ | ✅ |

三个进程不是设计洁癖，是 Electron 的物理事实加上一条产品要求：

1. **Chromium 强制两个**：主进程（Node + 系统能力）与渲染进程（沙箱里的界面）。
2. **后端必须能脱离 Electron 跑**：`pnpm host:dev`、`--dump-config`、`--once` 冒烟、
   `packages/<能力>/test` 里的服务测试，全部直接跑 `node`，不启动窗口。所以后端单独一个进程，
   由主进程用 `utilityProcess.fork` 拉起，而不是塞进主进程。

主进程里**没有业务**：只有窗口、菜单、对话框、协议、日志、更新。任何"项目文件怎么读"
这类问题都只能由 host 回答。

代价（接受）：

- 一条跨进程 RPC 与它的契约（[packages/core](packages/core)）；
- 主进程要管 host 的起停与端口握手；
- host 崩溃时界面还在，但只能提示"后端不可用"。

## 3. 包 = 能力 = 插件

三种东西，只有第二种能成为"能力"：

| 种类 | 是什么 | 导出插件吗 | 例子 |
| --- | --- | --- | --- |
| **库** | 被插件 import 的纯代码 | 否 | `core` `ui` `sdk` |
| **能力** | 一个插件：提供 ctx 名字，或注册窗口 / 插槽 / 模板 | 是（每进程最多一个） | `project` `git` `workbench` |
| **Bootstrap** | 创建 ctx、加载清单、Electron 平台适配 | 否 | `apps/desktop` |

**四条规则**（ADR 0009）：

1. **一个包 = 一个能力 = 每个进程最多一个插件。** 包可以有 host 半 + client 半 ——
   那是同一个能力的两个进程面，但同一边不许导出第二个插件。
2. **插件对外的面只有两种**：它 `provide` 的 ctx 名字，或它注册的窗口根 / 插槽 / 模板。
   其余都是私有实现（权限、存储这类是插件内部模块，不是独立能力）。
3. **库与 bootstrap 不是插件。** "一切皆插件"说的是**能力**。
4. **内置与第三方没有区别**，只差装在哪（仓库 vs `userData`）与信任确认。

三十三个包 + 一个应用：

| 分组 | 包 | 侧 | 提供什么 |
| --- | --- | --- | --- |
| 库 | `core` | — | 跨进程形状 + 领域纯规则 + **生成的词条 key 类型** |
| | `host` | host | 宿主运行时：环境路径 + RPC 注册表（`ctx.host`） |
| | `fs` | host | 文件读写：`readJson` / `writeJsonAtomic` / `ensureDir` / `appendLine` |
| | `yaml` | host | YAML 解析与序列化（`yaml` 库的薄封装） |
| | `ui` | client | 模板 / 插槽契约、stores、渲染器 |
| | `sdk` | client（内置与第三方） | 客户端桥：调宿主方法 |
| 宿主能力 | `project` | host | `ctx.project`：项目模型（`project.yaml`、当前项目、最近列表）与项目结构化内容（章节 / 卷 / 图鉴 / 线索的扫描、骨架新建与结构校验，ADR 0029） |
| | `config` | host | `ctx.config`：`.nide/config.yml` |
| | `preferences` | host | `ctx.preferences`：用户级偏好（语言 / 主题 / 密度 / 日志级别） |
| | `i18n` | host | `ctx.i18n`：词条注册表 + 解析（**容器**，不含语言） |
| | `theme` | host | `ctx.theme`：配色 token 注册表 + 解析（**容器**，原 `appearance`） |
| | `metrics` | host | `ctx.metrics`：尺度 token 注册表 + 解析（**容器**） |
| | `secrets` | host | `ctx.secrets`：密钥仓 |
| | `plugin-backend` | host | 插件后端子进程的 fork / 握手 / 调用 |
| | `windows` | host + client | `ctx.windows`：注册表 + 启动规则；并注册错误窗口（兜底必须与启动器同生共死，ADR 0028） |
| 变体（数据插件） | `i18n-zh-cn` `i18n-en-us` | host | 词条；`zh-cn` 是唯一真相源 |
| | `theme-dark` `theme-light` | host | 配色 token 的值 |
| | `metrics-compact` `metrics-comfortable` | host | 尺度 token 的值（间距 / 尺寸 / 圆角 / 字号） |
| 双半 | `log` | host + client | `ctx.logger`：控制台 + 文件 exporter；渲染进程转发主进程写盘（ADR 0016） |
| | `ai-provider` | host + client | `ctx.aiProvider`：供应商注册表 + 流式请求；**唯一持有密钥**；client 半是供应商设置页 |
| | `agent` | host + client | `ctx.agent`：回合 / 流式消费 / 工具；client 半是对话面板（ADR 0015） |
| | `git` | host + client | `ctx.git` + 版本控制 / 提交视图 |
| | `plugins` | host + client | `ctx.plugins`（清单 / 启停 / 贡献点 / 权限 / 存储）+ 插件管理界面 |
| | `workbench` `welcome` `settings` | host + client | host 半注册窗口描述符；client 半是窗口本体 |
| | `editor` | host + client | `editor.read` / `editor.write`（当前项目根内的文本文件，ADR 0031）；client 的 `MonacoEditor` / `EditorFileView`（vendored `@nide/monaco`，ADR 0030） |
| 客户端 | `editor` `explorer` | client | 编辑器 / 文件树的模板与 store |
| 应用 | `apps/desktop` | 三进程 | bootstrap：建 ctx、加载清单、Electron 适配 |

**分组目录**（ADR 0011 / 0012）：深度不限，规则三条。

```
packages/i18n/            ← 架子（没有 package.json）
  service/                @nide/i18n          容器：ctx.i18n
  zh-cn/                  @nide/i18n-zh-cn    变体：locale.json（中文是真相源）
  en-us/                  @nide/i18n-en-us
packages/theme/
  service/                @nide/theme         容器：ctx.theme
  dark/                   @nide/theme-dark    变体：tokens.json
  light/                  @nide/theme-light
packages/metrics/
  service/                @nide/metrics       容器：ctx.metrics
  compact/                @nide/metrics-compact
  comfortable/            @nide/metrics-comfortable
```

1. **目录是不是包，只看有没有 `package.json`。** 没有它就只是"架子"。文件属于
   **最近的祖先包**，所以任意深度都成立。
2. **容器放在保留段 `service/` 里**：`packages/<组>/service` 的包名是 `@nide/<组>`
   （`service` 是唯一允许"名字不等于路径后缀"的保留段）。子包名照常由路径推导。
3. **分组只能按"种类"分**：同一种包的**变体**（语言 / 主题 / 密度 / Provider），或同一
   子系统的**实现**（`storage/json`、`storage/sqlite`）。不能按"哪次迁移搬了谁"或"目录太长"分。

变体也是插件（只是数据），所以"加一种语言"与"加一个能力"是同一条路。

workspace 用 `packages/**`；门禁的包归属取最近的祖先 `package.json`。

依赖方向只有一句：**能力包只依赖 `core`**；双半包的 client 半还可依赖 `ui` / `sdk`。
任何包都不许 import 另一个能力的实现——能力之间只走 `ctx.<name>` 与事件。

加一个能力 = 加一个包（`package.json` 声明 `nide.host` / `nide.client`）+ 跑对应的生成器。
host 的清单是 `rows.generated.ts`，client 的是 `roster.generated.ts`（§4）。

## 4. 装配：两棵树，两份清单

两棵树各自装配。清单都来自**包元数据**（生成物），不是手写的装配代码：

| | host 树 | client 树 |
| --- | --- | --- |
| 树建在哪 | `apps/desktop/src/host`（bootstrap） | `apps/desktop/src/renderer`（bootstrap） |
| 清单来源 | 包元数据 `nide.host` → `rows.generated.ts` | 包元数据 `nide.client` → `roster.generated.ts` |
| 运行时形态 | 字符串 specifier（动态 `import()`） | 静态 `import()`（为了切 chunk） |
| 用户能改 | 只能禁用 / 配置（`<userData>/plugins.json`） | 不改 |

### 4.1 host：生成的清单 + 用户覆盖

```ts
// rows.generated.ts（生成物，勿手改）
export const HOST_ROWS = [
  { id: 'project', entry: '@nide/project/host' },
  { id: 'i18n', entry: '@nide/i18n/host' },
  { id: 'i18n-zh-cn', entry: '@nide/i18n-zh-cn/host' }
]
```

装配是四步，没有 YAML、没有 profile 目录：

1. 读 `HOST_ROWS`（生成物）；
2. 读 `<userData>/plugins.json`：`{ disabled: string[], config: Record<string, unknown> }`；
3. 合并：按 `id` 去掉被禁用的、注入 config；
4. 逐条 `await import(entry)` → `await ctx.plugin(module.default, config)`。

- **加一个宿主能力 = 加包 + 在 `package.json` 里声明 `nide.host` + 跑一次生成器**，
  不改装配代码。
- 行里的 `entry` 是**包名 + 子路径**（`@nide/project/host`），不是绝对路径 ——
  dev 由 pnpm 解析，打包时由 `build-host` 改写成相对路径。
- 用户不能新增内置项；**第三方插件的行由 `plugins` 能力在运行时追加**（M4）。
- 启动顺序由各自的 `inject` 决定，行序无语义。
- 不用 `plugin-loader` / `include`：我们只有一个前端，三层 patch（ADR 0003）里的
  "profile 自己的 `cordis.yml`" 永远是空的。见 ADR 0014。

`NIDE_HOME` 里只有 `user-data/` 与 `logs/`。

### 4.2 client：生成的花名册

- 每个 client 能力在 `package.json` 里声明：

  ```json
  "nide": { "client": { "entry": "./src/client/index.ts", "windowTypes": ["main"] } }
  ```

- `pnpm gen:client-roster` 把这些元数据读成一份**静态 import 表**
  （`apps/desktop/src/renderer/src/roster.generated.ts`），提交进仓库。
  生成物提交是为了让 Vite 能做静态分析、按窗口切 chunk —— 运行时读 `package.json`
  会绕开打包器。
- 引导壳只做三件事：起客户端 Cordis 树、按 `windowType` 过滤花名册、逐个 `ctx.plugin`。
- 生成器**只读 `package.json`，不按目录名过滤** —— 名字不能成为装配逻辑。

`predev` / `prebuild` 会重跑两个生成器；CI 校验生成物是最新的（`pnpm graph:check`
同一机制），所以"忘了跑脚本"不会变成白屏。

## 5. 跨进程通信

```
渲染进程 ──MessagePort(RPC)──► host          直连，不经过主进程
渲染进程 ──ipcRenderer──────► 主进程         窗口动作、对话框、确认框、日志
host     ──ctx.shell────────► 主进程         只有 Electron 才有的能力（见下）
主进程   ──utilityProcess────► host          起停、父端口 RPC（主进程自己要用时）
```

RPC 帧（形状在 [packages/core/src/contracts/host-rpc.ts](packages/core/src/contracts/host-rpc.ts)）：

```ts
{ type: 'rpc', id, namespace, method, args }
→ { type: 'rpc-response', id, ok, result | error }
```

- **namespace = 服务名**，与 `ctx.<service>` 一一对应；
- 权限只在 host 的 `RpcRegistry` 上判一次（插件调用带 `caller.pluginId`，核心 UI 不带）；
- 主进程与渲染进程共用同一个注册表实现，不各自发明协议。

**反向桥（`ctx.shell`）**：host 里没有 Electron，但 `safeStorage`、`nativeTheme`、
系统对话框只在主进程。host 通过 `ctx.shell.call('safeStorage.encrypt', [明文])` 请求，
主进程执行后回包。桥在 [apps/desktop/src/host/shell.ts](apps/desktop/src/host/shell.ts)。

**为什么形状放在 `core` 而不是各写一份**：同一个字符串（频道名、参数前缀、错误码）
只要两端各写一次，改的时候就会漏一边，症状是"不报错但界面不对"。`core` 是三个进程
唯一都能 import 的地方，所以它必须零依赖 —— 否则会把 A 进程的实现拖进 B 进程。

## 6. 前端：窗口 / 模板 / 插槽

前端只有三种东西，没有第四种（ADR 0006）。

**窗口是注册的**（ADR 0018）：窗口包的 host 半把描述符（id、尺寸）注册进 `ctx.windows`；
`windows` 按规则算出启动时开哪扇；主进程只照着描述符建 `BrowserWindow`，不再有
写死的 `WINDOW_SPECS`。**没有"必存在清单"**：窗口只在打开时才发现缺失，此时回退到错误窗口；
连错误窗口都没有才是致命错误。

| 类型 | 是什么 | 放在哪 | 有状态吗 | 能进插槽吗 |
| --- | --- | --- | --- | --- |
| **窗口** | 页面级单元：host 半注册描述符，client 半是某个业务包的一面 | `packages/<业务>/`（如 `welcome` / `settings` / `workbench`） | 有（窗口自己的 store） | 不能（窗口不参与装配） |
| **模板·终态** | 只吃 props 的展示单元（Button / Input / StatusBar） | `packages/ui/src/kit/` 或业务包内 | 无 | 能 |
| **模板·组合** | `implements` 某个布局接口、提供该接口要求的插槽（SidebarLayout / TitleBar / WorkbenchLayout） | `packages/ui/src/kit/` 或业务包内 | 无 | 能 |
| **插槽** | 接口里的一个签名（名字 + 它接受的接口），**不是组件** | 接口定义在 `packages/ui-contracts/` | — | — |

```tsx
// 接口 = 插槽签名表（ADR 0024）；模板 implements 后，插槽集合由接口推导
const LayoutInterface = defineInterface('layout.workbench', {
  nav: CONTENT,
  main: CONTENT,
  status: CONTENT
})

const Button = defineTemplate({ name: 'Button' }, (props: ButtonProps) => …)

const WorkbenchLayout = defineTemplate(
  { name: 'WorkbenchLayout', implements: [LayoutInterface] },
  (props) => …
)

// 装配：插槽里只能是模板元素，且必须实现该插槽要求的接口
<WorkbenchLayout
  slots={{
    nav: <ExplorerPane />,
    main: <EditorTabs />,
    status: <StatusBar text={status} />
  }}
/>
```

四条规则：

1. **插槽里只能是模板元素**。原生 DOM、纯文本、第三方组件一律不允许；空位用 `null` /
   `false`，多个模板用数组（keyed / list），不用 Fragment。
2. **插槽是接口**：模板必须 `implements` 该插槽要求的接口才能插进去（ADR 0024）；
   接口名与插槽名都是公开契约，改名即破坏性变更。
3. **终态模板不得声明插槽**，也不接收 `children` —— 内容只能走 props。
4. **组合模板必须声明插槽**；插槽来自它实现的接口。
5. **模板无业务状态**：数据向下（props）、事件向上（回调）。状态在窗口或功能 store 里。

两种装配，各有各的场合：

- **静态**（窗口内、模板之间）：`slots` 属性传元素，编译期由 TS 检查。
- **动态**（插件把界面插进宿主）：走插槽注册表，注册时用
  `__nideTemplate` 上的元数据校验 —— 插件 bundle 在运行时才出现，
  类型管不到它，所以必须有这一层运行期兜底。

所以：

- **窗口不 import 任何功能的具体模板**。窗口只声明"这里有一块地方"，功能把自己的
  **模板**注册上去（注册的东西也必须带模板元数据）。
- "加一个视图"不改窗口；"关掉一个功能"不留空 import。
- 跨窗口共用的状态在 `ui/src/stores`；只属于一个功能的状态在该功能包里。

**启动窗口**：主进程问 host 的 `windows` 要"开哪扇 + 多大"，拿到描述符后建
`BrowserWindow`，把 `--nide-window=<id>` 塞进 `additionalArguments`。要打开的窗口若未注册
→ 主进程打开 `window-error` 并显示原因；`window-error` 也没注册 → host 在 `ready` 之前
`fatal`，启动失败（ADR 0018）。

## 7. 插件模型

一个插件就是一个能力包（ADR 0009）。目录形状：

```
packages/<能力>/
  package.json            name / description / nide.host / nide.client / 权限与贡献点（若有）
  src/host/index.ts       host 半（可选）：export default { name, inject, apply }
  src/client/index.ts     client 半（可选）：导出 clientPlugins
  src/kit/*.tsx           只有本能力用的模板（不进 ui 包）
  README.md  AGENTS.md
```

- 两个半至少有一个；**同一边只能导出一个插件**。
- 插件只能 import **`core`**；client 半还可 import `ui` / `sdk`。不许 import 别的能力的
  实现 —— 能力之间只走 `ctx.<name>` 与事件。
- 插件对外的面只有两种：它 `provide` 的 ctx 名字，或它注册的窗口根 / 插槽 / 模板。
- 插件 UI 注册的是**模板**（带 `__nideTemplate` 元数据），由插槽渲染；
  运行期校验，因为插件 bundle 在运行时才出现（ADR 0006）。
- 事件必须带自己的命名空间；核心事件在 `core` 里静态声明（ADR 0007）。
- **第三方插件是同一个形状**，差别只有两点：装在 `userData/plugins`；UI 打成 IIFE
  bundle 由宿主注入（因为它进不了主 bundle）。安装时有一次信任确认。
- **没有 `manifest.json`**：插件的 id / 权限 / 贡献点 / 后端入口都在 `package.json` 的
  `nide.plugin` 里（ADR 0019）。Cordis 本身不需要任何元数据文件 —— 它只要求一个导出
  `{ name, inject, apply }` 的模块。
- 权限点是数据（`nide.plugin.permissions`），由 `plugins` 能力展开并在 RPC 上拦。
  沙箱排在 M7（ADR 0008），今天只保证三条缝：插件后端已在独立进程、权限点是数据、
  插件不持有裸 `ctx`。

## 8. 构建与打包

| 目标 | 命令 | 产物 |
| --- | --- | --- |
| 主进程 / preload / 渲染进程 | `pnpm build`（electron-vite） | `out/main`、`out/preload`、`out/renderer` |
| host | **待补**（M6） | `out/host`（同构目录 + 依赖闭包） |
| 插件 UI | **待补**（M4） | `<插件>/dist/client.js`（IIFE） |

> 打包链路尚未实现。开发期 host 直接跑源码（`node apps/desktop/src/host/index.ts`，Node ≥ 24
> 原生剥类型），所以现在不需要编译产物；M6 会补 `build:host` 与 asar 方案，并新写一条 ADR。

host 走"编译成目录"而不是单文件 bundle：清单里的 `entry` 是**运行时按路径 import** 的，
保留目录结构最省事。打包后 host 必须落在 asar 外（`asarUnpack`），因为清单要动态
import 真实文件。

## 9. 启动顺序

```
pnpm dev
└─ electron-vite dev
   └─ 主进程 apps/desktop/src/main/index.ts
      ├─ 装日志 → 注册协议 → whenReady
      ├─ 注册 IPC（窗口/项目/确认框）
      ├─ utilityProcess.fork(apps/desktop/src/host/index.ts)  ← 等 {type:'ready'}
      ├─ 向 host 要启动窗口（windows）← 拿到描述符：id + 尺寸
      ├─ 建窗：additionalArguments 带上窗口 id / 语言 / 主题
         ├─ preload 暴露 window.hostAPI + window.__NIDE_BOOT__
         └─ 渲染进程 apps/desktop/src/renderer/src/main.tsx
            ├─ 建客户端 Cordis 树
            ├─ 按 windowType 过滤花名册，逐个 ctx.plugin
            └─ 渲染 <Slot name="main.root">
```

host 侧：

```
apps/desktop/src/host/index.ts          ← bootstrap：造 ctx 的那部分
├─ 解析 --home / --user-data
├─ 读生成的内置清单 + 合并 <userData>/plugins.json（禁用 / config）
├─ new Context() → 挂 rpc / hostEnv / events
├─ 逐条 import(entry) → ctx.plugin(...) → 等全部激活（15s 超时）
├─ 注册 host RPC 命名空间 → 向主进程报 ready
└─ 常驻，等 SIGINT / 父进程 shutdown
```

## 10. 不变量（可检查）

| # | 不变量 | 谁检查 |
| --- | --- | --- |
| 1 | `core` 不依赖任何包，不碰 node / electron / DOM | `pnpm lint:imports` |
| 2 | host 半不依赖 `ui`；`ui` 不依赖任何能力包 | `pnpm lint:imports` |
| 3 | 每个包有 `README.md` + `AGENTS.md`，`package.json` 有 `description`，`docs/PACKAGES.md` 列出它 | `pnpm lint:docs` |
| 4 | 跨包只用包名（`@nide/<包>/<子路径>`），且写进自己的 `dependencies` | `pnpm lint:imports` |
| 5 | 插槽里只有模板元素；终态模板不声明插槽、不接收 `children` | 类型 + 运行期校验（ADR 0006） |
| 6 | 事件先声明后使用；`emit` / `on` 只接受句柄 | 类型 + 注册表（ADR 0007） |
| 7 | 插件不持有裸 `ctx`、不 import `host` / `apps` | `pnpm lint:imports` + sdk 的导出面 |
| 8 | 迁移完成时旧路径必须已删除（不许两条路并存） | 代码评审 + `pnpm check` |
| 9 | 只有 bootstrap `new Context()`；全仓不 import `cordis-plugin-*`；DSH 专有 API 有理由 | `pnpm lint:imports` |
| 10 | 每个导出都有 JSDoc（做什么 / 失败形态 / 副作用） | `pnpm lint`（eslint-plugin-jsdoc） |

## 11. 进程内事件

事件只在**一棵 Cordis 树内**传播：host 树里的事件只在 host 内，渲染进程树里的事件只在
渲染进程内。跨进程一律走 RPC + 流式推送 —— 那是传输，不是事件总线（ADR 0007）。

事件**必须先声明再使用**，`emit` / `on` 只接受声明返回的句柄，不接受字符串：

```ts
// core/src/contracts/events/project.ts —— 核心事件：静态声明，两端 import 同一个句柄
export const PROJECT_OPENED = declareEvent({
  name: 'project/opened',
  mode: 'emit',
  payload: (project: ProjectListItem) => project
})

// 使用
ctx.events.emit(PROJECT_OPENED, project)
ctx.events.on(PROJECT_OPENED, (project) => …)

// 插件事件：运行时注册，名字强制带插件前缀
const onChange = ctx.events.declare('plugin:demo/widget-changed', 'emit', (id: string) => id)
```

- **注册表只做三件事**：名字唯一性、命名空间检查（插件只能用自己的 `plugin:<id>:` 前缀）、
  内省（`ctx.events.list()` 给插件管理页与调试用）。
- **分发语义仍归 Cordis**：`emit` / `waterfall` / `bail` / `serial` 四种模式原样透传，
  不自己实现一套。
- **插件拿不到裸 `ctx`**，所以它绕不过注册表 —— 这是"注册式"能成立的前提，也是
  `sdk` 必须存在的理由之一。

## 12. 变体与 token

三个轴用同一套机制（ADR 0012）：**容器服务 + 变体包**。UI 只经服务取值，不硬编码。

| 轴 | 服务 | 变体提供 | 语义 |
| --- | --- | --- | --- |
| `i18n` | `ctx.i18n` | 词典（key → 文本） | 文案 |
| `theme` | `ctx.theme` | 配色 token 的值 | 颜色 |
| `metrics` | `ctx.metrics` | 尺度 token 的值 | 间距 / 尺寸 / 圆角 / 字号 |

### 12.1 文案键

```
<namespace>.<area>.<name>
```

- **namespace = 定义这段界面的包**，由 `package.json` 的 `nide.i18n.namespace` 声明
  （默认取包名去掉 `@nide/`）。`common.*` 保留给 `ui`；第三方插件强制 `plugin.<id>`。
- **area = 场景**：`tooltip` / `menu` / `button` / `error` / `dialog`，可省略但同一功能内一致。
- 例子：`editor.tooltip.save`、`workbench.menu.file.open`、`common.button.cancel`。

按"定义者"而不是"场景"分，是因为键必须能回答**谁负责改它**：按场景分会让改一个提示变成
全仓搜索。

### 12.2 token

```
<group>.<name>        例：color.surface.base、space.sm、radius.md、font.body
```

- 每个 service 声明 schema：token 名 + 类型（color / length / number / shadow / font），
  标记必填。
- 服务把解析结果生成 CSS 变量 `--nide-<token，点换横线>`；UI 只用
  `var(--nide-space-sm)` 或 `useToken('space.sm')`。
- 语义命名优先：`color.surface` 而不是 `color.gray-100`；值里允许引用别的 token
  （`{ ref: 'color.surface' }`），解析时递归并做环检测。

### 12.3 完整性：CI 严格，运行时回落且可见

内置变体与第三方插件是两种东西，规则不能一刀切：

| 场景 | CI | 运行时 |
| --- | --- | --- |
| 内置变体缺 key / 多出死词条 | **失败** | 进不了仓库，所以不会发生 |
| 内置变体缺必填 token | **失败** | 同上 |
| 第三方插件缺 key | 不适用 | 回落 `zh-cn`，记一条 warn（同一 key 只记一次） |
| `zh-cn` 自己缺 key | **失败**（key 类型由它生成） | 返回 key 字面量，dev 下 `console.error` |
| 第三方主题缺必填 token | 不适用 | **拒绝激活该变体**，回落到该轴默认变体，设置页显示原因 |

- 每个轴有一个默认变体：`i18n` → `zh-cn`、`theme` → `dark`、`metrics` → `comfortable`。
- 回落链只有一跳：当前变体 → 该轴默认 → 字面量（文案）或报错（token）。
- **回落必须可见**：warn + `ctx.<轴>.missing()` 诊断数据 + 设置页/插件页提示。
  静默回落才是问题，回落本身不是。
- 这不违反 ADR 0005：0005 禁的是同一功能有两套实现；这里是**同一个解析器里的取值顺序**。

为什么第三方必须容错：插件版本永远可能落后于宿主（用户装了旧插件、作者没跟进新 SDK）。
把插件当内置包处理，结果是"装一个语言包让整个应用起不来"。

### 12.4 权威在 host，渲染进程拿快照

- 三个服务跑在 host 树上，是"当前生效值"的唯一权威，也负责读写偏好。
- 渲染进程在**首帧之前**拿一次快照（字典、解析后的 token 表、当前变体 id），
  之后切换时由 host 推事件、重新下发。
- **不在渲染进程再跑一套同样的服务**：两套状态必然漂移（主题上表现为闪错色、文案上表现
  为两处不一致）。
- 首帧快照必须走同步通道（建窗参数 / `__NIDE_BOOT__`）；异步取会先画一帧默认值。

### 12.5 `metrics` 只表达尺度，不表达结构

- 允许：`space.*`、`size.*`、`radius.*`、`font.*`。
- **禁止**：分区数量、分区位置、窗口结构 —— 那是 `window-*` 包的事（模板树，ADR 0006）。
- 名字用 `metrics` 而不是 `layout`：后者在本仓库已经被"窗口布局（分区、模板树）"占用。
- 理由：结构一旦数据化，就有两套布局系统，谁生效说不清。

### 12.6 门禁

- `gen:i18n-keys`：zh-cn → key 联合类型；**内置**变体缺 key 或多出 key = CI 失败。
- `gen:tokens`：schema → token 名联合 + CSS 变量清单；**内置**变体缺必填 token = CI 失败。
- `lint:tokens`：扫 UI 源码里的字面量颜色与 px 间距（M2 起）。
- `t()` 的 key 由生成类型限定，拼错 = 编译错误。

## 13. 与旧实现的关系

旧实现（`main` 分支）有 37 个包、三个构建、两套 import 约定、19 处"新路失败回落到旧路"。
它跑起来了，但也有三个结构问题：包按层拆碎（窗口也是包）、规则在第四次重构时才出现、
每次迁移都留兜底，于是没人说得清哪条路是活的。

这次重写的**顺序**是：文档 → 规则（可执行）→ 骨架 → 业务。

**旧实现不是设计来源。** 它是事实来源：Electron 必须三个进程、打包后 asar 里的动态
import 会坏、Monaco 的 NLS 必须在求值前设好、Windows 路径有三个边界 —— 这些是踩出来的
事实，值得继承。但它当时的**结构**（包怎么切、装配怎么做、窗口是不是包）不继承：那些正是
这次要换掉的东西，理由写在 [docs/adr](docs/adr)。

技术栈是唯一整体继承的选择（TypeScript / Cordis / Electron / React / Vite / Vitest），
因为换栈的收益与这次要解决的问题无关。

旧代码可以考古，但**抄之前先问"这是事实还是当时的结构选择"**：

```bash
git show main:packages/host/src/index.ts
git checkout main -- packages/host/src          # 只取某个包
git log -S "asarUnpack" --oneline                # 考古某个决定
```

具体决定了什么、为什么：[docs/adr](docs/adr)。







## 14. 项目磁盘格式

一个小说项目长这样（完整规则见 [ADR 0022](docs/adr/0022-project-disk-format.md)）：

```
<项目根>/
  .nide/
    project.yaml     项目参数（进版本库）：chapter / compendium / outline / agents / writing_style
    config.yaml      会话状态（最近章节 + 视图状态，git 忽略）
    .gitignore
  chapter/           章节，可嵌套；目录可有 chapter.yaml（卷），每章 .md + 同级 .yaml
  compendium/        图鉴，可嵌套；目录里可有 compendium.yaml（name / field[]）
  clue/              线索，可嵌套；一条线索一个 YAML（name / desc / related[]）
  OUTLINE.md
  AGENTS.md
  WRITING-STYLE.md
```

- `project.yaml` 里的路径**相对项目根**，拒绝绝对路径。
- `project` 包是这份格式的所有者：其它能力从 `ctx.project` 拿分区路径，不自己拼。
- 解析用 `yaml` 库（ADR 0022），失败带 `文件:行:列`；单个文件坏掉不崩应用，启动落到
  `window-error`。














