# AGENTS.md — apps/desktop

## 硬约束

1. **主进程不写业务。** 读文件、解析章节、拼接项目路径 → 只能出现在某个能力包的 host 半。
   主进程只做窗口、菜单、对话框、协议、日志、更新、以及"拉起 host"。
2. **不 import 任何能力的实现。** host 侧能力按生成的清单（`rows.generated.ts`）动态
   `import()`，client 侧按花名册动态 `import()`；两棵树都只认清单。
3. **渲染进程不直接调 Electron。** 一律走 preload 暴露的 `window.hostAPI` / `window.nideHost`。
   preload 里不写业务，只做转发与形状校验。
4. **不 import 能力包。** host 侧能力按生成的清单动态 `import()`，client 侧能力按
   花名册动态 `import()`。窗口不 import 功能的具体模板（ADR 0009 / 0006）。
5. **新窗口 = 新包** `packages/window-<名>`（声明 `nide.client.windowTypes`）+ 跑
   `pnpm gen:client-roster`。主进程**不写死窗口**（ADR 0018）：它只问 host 要描述符再建窗。

## preload 的约规

- 只暴露**函数**，不暴露通道名（否则渲染进程能往任意 channel 发任意载荷）。
- 每个暴露的方法都要有类型，类型来自 `core`。
- 不许在这里做"新路失败回落旧路"。要么有，要么没有。

## 渲染进程

- 启动顺序有理由（日志 → Monaco NLS → 词条 → 主题 → 视图），改动前先读
  `src/renderer/src/main.tsx` 顶部的注释。
- 窗口形态已定：**独立 `BrowserWindow`**（ADR 0017）。`window-project` / `window-welcome` /
  `window-error` 共用一个 HTML 入口，`additionalArguments` 带 `--nide-window=<id>`；
  preload 同步读，异步读会闪一帧。
- Monaco 只在 `window-project` 动态 import；欢迎/错误窗口不该付这份代价。

## 检查

```bash
pnpm dev
pnpm typecheck
pnpm build
```

