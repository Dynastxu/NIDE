# 重建顺序

每个里程碑写完才进下一个。**不并行**：并行是上一次变成缝合怪的起点。

一个里程碑算完成，必须同时满足：

1. `pnpm check` 绿；
2. 该里程碑的验收项逐条能手工验证；
3. 涉及的结构决定已写进 ADR；
4. 没有"暂时保留的旧路径"。

---

## M0 — 骨架（进行中）

**先决**：窗口形态已定（ADR 0017/0018）；0006（模板/插槽）、0007（事件句柄）、
0009（包=插件）、0010（花名册）、0018（窗口注册）的骨架要在本阶段一起立起来 ——
它们互相牵制，分两次做等于改两遍。

**做什么**：工程可跑的最小闭环，只建**必要**的包（不一次建 32 个）。交付顺序固定，
一次一个：

0. 工程脚手架（不是包）：根 `package.json`、`pnpm-workspace.yaml`、tsconfig ×3、
   eslint（含 `eslint-plugin-jsdoc`）、prettier、vitest、两个门禁脚本 ✅
1. `core` ✅ 2. `ui` ✅ 3. `sdk` ✅ 4. `log` ✅ 5. `kernel` 6. `project` 6. `windows` 7. `windows-launcher`
8. `window-main` 9. `window-error` 10. `apps/desktop`

| 建什么 | 为什么是它 |
| --- | --- |
| `core` / `ui` / `sdk` | 三棵树都依赖底座；模板与插槽契约在 `ui` |
| `log` | 三个进程从第一天就要日志；晚建等于到处 `console.log` 再回收 |
| `kernel`（库） | 宿主运行时契约；`project` 起就要 `ctx.rpc` / `ctx.hostEnv` 的类型（ADR 0020） |
| `project`（host） | 唯一需要的最小宿主能力：证明生成的清单能装、RPC 能通 |
| `windows` / `windows-launcher`（host） | 启动时不写死窗口：注册表 + 规则函数（ADR 0018） |
| `window-main` / `window-error`（双半） | 最小可启动组合：一扇正常窗口 + 一扇"缺窗口时"的错误窗口 |
| `apps/desktop` | bootstrap：三个进程 + 两棵树 |

其余 22 个包在 M1–M7 按里程碑逐个建。

**验收**

- [ ] `pnpm install` 成功
- [ ] `pnpm host:dump` 打印出 `project` 这一行
- [ ] `pnpm host:smoke` 启动后干净退出
- [ ] `pnpm dev` 打开主窗口，界面显示 host 的 `host.ping` 结果
- [ ] 主进程不写死窗口：把 `window-main` 的 host 半注释掉 → 启动落到 `window-error`
- [ ] 把 `window-error` 也注释掉 → host 在 `ready` 之前 `fatal`，启动失败且日志说明原因
- [ ] `pnpm gen:client-roster` 的生成物与元数据一致（`--check` 通过）
- [ ] `pnpm check` 全绿（typecheck / lint / lint:imports / lint:docs / format / test）
- [ ] 关掉应用后不残留 host 进程
- [ ] 模板校验可用：往插槽塞一个裸 `<div>`，dev 下报错
- [ ] 能力包里写 `new Context()` 或 import `@deepseek-ai/cordis-plugin-*` → `lint:imports` 报错
- [ ] 每个导出都有 JSDoc；删掉一个 JSDoc 后 `pnpm lint` 报错

**不做**：任何业务（项目列表、文件、编辑器、插件、AI）。

---

## M1 — 项目与文件

**做什么**：`project` 服务（`projects.json` 的唯一实现）与 `content` 服务（读目录、读文本、
写文本、新建、改名、删除）；欢迎窗口列项目，主窗口打开项目。

同时把 **i18n / theme / metrics 三个变体轴**建起来（ADR 0012）：窗口标题、主题、间距在
M1 就要用，晚建等于所有文案、颜色、间距先写死再改一遍。

- `preferences`（用户级偏好：语言 / 主题 / 密度）
- `i18n/service` + `i18n/zh-cn`（真相源）+ `i18n/en-us`
- `theme/service`（原 `appearance`）+ `theme/dark` + `theme/light`
- `metrics/service` + `metrics/compact` + `metrics/comfortable`
- `pnpm gen:i18n-keys`（zh-cn → key 类型）、`pnpm gen:tokens`（schema → token 名）

**验收**

- [ ] 首次启动没有项目 → 欢迎窗口；打开一个目录后进入主窗口
- [ ] 目录被外部删掉 → 界面给出原因，不崩
- [ ] 重启后恢复到上次的项目
- [ ] 路径越界（`../../etc`）被 host 拒绝
- [ ] 服务层测试覆盖：读、写、删、改名、越界
- [ ] 切 `zh-CN` / `en-US` 后界面文字全变（没有残留硬编码）
- [ ] 切深浅色 / 紧凑宽松后**首帧不闪**（快照在建窗前注入）
- [ ] 往 `t()` 传一个不存在的 key → 编译报错
- [ ] 内置变体（en-us / light / compact）缺 key 或缺 token → CI 失败
- [ ] 模拟第三方插件缺 key → 运行时回落中文、记一条 warn、插件页显示"缺 N 条"
- [ ] 模拟第三方主题缺 token → 该变体被拒绝启用、回落到默认主题并提示原因

**关键约束**：渲染进程只声明"我想读哪儿"，不声明"我允许读到哪儿" —— 范围判断在 host。

---

## M2 — 编辑与文档状态

**做什么**：Monaco、标签页、脏标记、保存、关闭确认。跨窗口共用的文档状态进 `ui/stores`。
Monaco 只在主窗口动态加载（欢迎/设置窗口不该付这份代价）。

**验收**

- [ ] 打开文件 → 编辑 → 未保存标记 → 保存
- [ ] 关标签 / 关窗口 / 换项目时都会问"要不要保存"
- [ ] 欢迎窗口与设置窗口不加载 Monaco（检查 chunk）
- [ ] 所有可复用控件都是 `defineTemplate`；插槽里没有原生 DOM / 文本 / 第三方组件
      （dev 校验能报出来）
- [ ] 保存后外部改动能被发现（版本号/时间戳比对）

---

## M3 — 项目模型

**做什么**：章节、frontmatter、伏笔、图鉴、概述。纯规则进 `core/domain`，读写进 host 服务。
这是 NIDE 区别于普通编辑器的部分。

**验收**

- [ ] 章节编号由文件名与 frontmatter 共同决定，规则只有一份（`core`）
- [ ] 改进度、伏笔表、图鉴在重启后保持
- [ ] 规则函数有单测（含 Windows 路径、末尾斜杠、空文件）

---

## M4 — 插件

**做什么**：`nide.plugin` 元数据、贡献点（视图 / 设置页 / 语言包）、权限、每插件存储、插件后端子进程、
插件管理界面、`sdk` 的真实 API。

**验收**

- [ ] 内置插件与第三方插件走同一份 `nide.plugin` 元数据（没有单独的 manifest.json）
- [ ] 禁用插件后它的视图消失，重启仍禁用
- [ ] 插件调未声明的 RPC → 被拒绝并给出原因
- [ ] 插件后端崩溃不影响宿主
- [ ] 插件 UI 只能通过 `sdk` 与 `ui` 工作（`lint:imports` 拦住越权）

---

## M5 — AI

**做什么**：按 ADR 0015 拆两个包先建：

- `ai-provider`：供应商注册表、密钥（经 `ctx.secrets`，走主进程 `safeStorage` 反桥）、
  流式请求 `stream(request)`、`ai/before-request` 事件；client 半是供应商设置页。
- `agent`：回合循环、流式消费、工具调用、`ai/request-settled` 遥测；client 半是对话面板。

**验收**

- [ ] 密钥只写不读（界面只能看到掩码）；`ProviderSummary` 里没有 key 字段
- [ ] 任何 RPC 返回值与事件载荷都不含密钥（有测试断言）
- [ ] 流式分片按请求回到发起窗口，不广播
- [ ] 取消请求后连接被关闭
- [ ] `ai/before-request` 能拦住一次请求（限额/脱敏的接缝可用）
- [ ] 供应商配置错误时给出可读原因

---

## M6 — 打包

**做什么**：`build:host`（host 编译到 `out/host`）、asar 与 `asarUnpack`、CI、发布产物。

**验收**

- [ ] `pnpm build` + 打包后能启动，host 从 `out/host` 跑（`--dist-root`）
- [ ] 不依赖源码树
- [ ] 干净机器上装完就能用

**这一阶段必须先写 ADR**：host 的编译产物如何改写 `@nide/*` 裸包名（旧实现是在发射期
重写成相对路径），以及 asar 里动态 import 的处理。

---

## M7 — 插件沙箱（延后，触发条件见 ADR 0008）

**做什么**：把插件后端进程的权限降下来（fs / net / exec 受 `nide.plugin.permissions` 约束），
让"声明"变成"运行时强制"。

**开始条件**（任一）：第三方插件开始被真实用户安装；或出现一次插件误删/误发文件的事故。

**验收**

- [ ] 未声明 `fs:project` 的插件读不到项目文件（不是报错，是内核层面拒绝）
- [ ] 未声明 `network` 的插件发不出请求
- [ ] 现有插件在声明完整权限后行为不变

**这一阶段必须先写 ADR**：选用哪种隔离（子进程权限降级 / WASI / 受限 fs），
以及它如何与现有 `permissions` 对齐。

---

## 明确不做

- 多人协作、账号体系、云同步；
- 插件沙箱隔离（第三方插件拿完整 Node 权限，安装时明确确认）；
- 跨平台之外的系统集成（如 macOS 原生菜单以外的深度定制）；
- 通用编辑器能力（LSP、调试器、终端）。需要时再单独立项，不塞进里程碑。


