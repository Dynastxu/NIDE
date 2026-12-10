# apps/desktop

**Electron 应用。三个进程的 bootstrap 都在这里。**

它不做能力：不读项目文件、不解析章节、不注册窗口。能力都在 `packages/<能力>` 里，
由两棵树装配进来（ADR 0009）。

## 目录

```
src/
  main/index.ts        主进程：菜单 → IPC → 拉起 host → 按计划建窗 → 每次加载接 RPC 端口
  host/
    index.ts           等端口 → 建 Cordis 树 → 逐条挂 HOST_ROWS → 报启动计划
    rows.ts            内置能力的宿主入口清单（M0 手写，gen:host-rows 后替换）
  preload/index.ts     桥：window.nideHost / window.nideWindow / window.__NIDE_BOOT__
  renderer/
    index.html         窗口 HTML（正文只有 #root 与入口脚本）
    src/main.tsx        引导壳：预填花名册、词条、标题栏、按 __NIDE_BOOT__ 挂窗口
    src/roster.generated.ts  生成物：窗口 id → client 组件（ADR 0010）
    src/roster.types.ts      花名册的类型转出
    src/styles/app.css       Tailwind 入口、主题变量、壳布局
```

窗口、编辑器、文件树都**不在这里** —— 它们在 `packages/*`（`welcome` / `settings` /
`workbench` / `windows` 等）。

## 环境变量

主进程读、并转发给 host（`forkHost`）：

| 变量 | 作用 | 默认 |
| --- | --- | --- |
| `NIDE_HOME` | 用户数据根 | `~/.nide` |
| `NIDE_USER_DATA` | 应用 userData 目录 | `app.getPath('userData')` |
| `NIDE_APP_ROOT` | 应用根（asar / 仓库根） | `app.getAppPath()` |
| `NIDE_DEV` | 是否开发态 | 由 `app.isPackaged` 推导 |
| `NIDE_STARTUP_WINDOW` | **开发用**：强制启动窗口 id（跳过启动规则） | 不设 |

调试工作台窗口：

```powershell
$env:NIDE_STARTUP_WINDOW='window-workbench'
pnpm dev
```

## 边界

- 主进程里没有业务：只有窗口、菜单、对话框、协议、日志，以及 host 的起停。
- 渲染进程里没有文件 IO：读项目、解析章节都走 `window.nideHost.invoke`。
- 渲染进程不直接调 Electron：只经 preload 暴露的两个对象。
- 窗口不在主进程里写死：id 与尺寸来自 host 的 `windows` 注册表。

## 三个进程各自的入口

| 进程 | 文件 | 由谁启动 |
| --- | --- | --- |
| 主进程 | `src/main/index.ts` | Electron（根 `package.json` 的 `main`） |
| host | `src/host/index.ts` | 主进程 `utilityProcess.fork` |
| 渲染进程 | `src/renderer/index.html` → `src/renderer/src/main.tsx` | 主进程建窗加载 |
