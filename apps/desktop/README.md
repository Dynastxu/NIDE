# apps/desktop

**Electron 应用。三个进程的 bootstrap 都在这里。**

它不做能力：不读项目文件、不解析章节、不注册窗口根。能力都在 `packages/<能力>` 里，
由两棵树装配进来（ADR 0009）。

## 窗口预览（不需要 Electron）

```bash
pnpm dev:preview
```

打开 `http://localhost:5173/preview.html`。查询参数：

| 参数 | 作用 |
| --- | --- |
| `window` | 要预览哪扇窗（现在只有 `window-error`） |
| `missing` | 错误窗口显示的"哪个窗口没找到" |
| `reason` | 失败原因 |

它把窗口的 client 半直接渲染在浏览器里，跳过了主进程 / preload / 客户端树 —— 窗口界面
写完就能看，不用等整条链路接通。

## 目录

```
src/
  main/                 主进程（Electron 平台适配）
    index.ts            入口：日志 → 协议 → whenReady → IPC → 拉起 host → 建窗
    host-process.ts     fork host、握手、退出
    window.ts           建窗（WINDOW_SPECS）+ additionalArguments
    ipc/                渲染进程 ↔ 主进程通道
  host/                 host 进程的 bootstrap
    index.ts            读清单 + 合并用户覆盖 → 建 ctx → 逐条 plugin → 常驻
    rows.generated.ts   生成物：内置能力的宿主入口清单（ADR 0014）
    boot.ts             建 Cordis 树、逐条 ctx.plugin、等激活
    shell.ts            反向桥：host 调 Electron 主进程（safeStorage 等）
  preload/
    index.ts            桥：window.hostAPI / window.nideHost / window.__NIDE_BOOT__
  renderer/
    index.html
    src/main.tsx        引导壳：建客户端树、按 windowType 过滤花名册
    src/roster.generated.ts   生成物：client 能力的静态 import 表（ADR 0010）
```

窗口、编辑器、文件树都**不在这里** —— 它们在 `packages/window-*`、`packages/editor`、
`packages/explorer`。

## 边界

- 允许依赖：`core`、`ui`、`sdk`。**不** import 任何能力包的实现：host 侧的能力是按
  生成清单里的 `entry` 动态 `import()` 的；client 侧是按花名册动态 `import()` 的。
- 主进程里没有业务：只有窗口、菜单、对话框、协议、日志、更新，以及 host 的起停。
- 渲染进程里没有文件 IO：读项目、解析章节都走 `window.hostAPI`。
- 窗口不 import 功能的具体模板：窗口用 `defineWindow` 声明插槽，功能注册模板。

## 三个进程各自的入口

| 进程 | 文件 | 由谁启动 |
| --- | --- | --- |
| 主进程 | `src/main/index.ts` | Electron（根 `package.json` 的 `main`） |
| host | `src/host/index.ts` | 主进程 `utilityProcess.fork` |
| 渲染进程 | `src/renderer/index.html` → `src/renderer/src/main.tsx` | 主进程建窗加载 |

