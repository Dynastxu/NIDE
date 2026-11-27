# AGENTS.md — packages/core

这个包被**三个进程**同时 import，所以它是全仓改动影响面最大的地方。

## 硬约束

1. **不许 import 任何包**，包括 `import type`。`pnpm lint:imports` 会对本包特判。
2. **不许出现** `node:`、`electron`、`document`、`window`、`process`、`fs`。这里既跑在
   Electron 主进程，也跑在浏览器里。
3. **不许有运行时依赖**（第三方也不行）。它必须是"能被任何 bundler 直接吃掉的纯 TS"。
4. **不许放 IO**。需要读文件的规则不属于这里 —— 把"要读什么"作为参数传进来，
   让 host 读。

## 在这里加东西

- **加一个频道名**：加进 `src/contracts/<域>.ts`，然后**在同一个 PR 里**改发送端与接收端。
  只加常量不改两端 = 死代码。
- **加一条规则**：先问"渲染进程要不要算它"。不要 → 放那个能力包的 host 半
  （`packages/<能力>/src/host/`）。要 → 放这里，并补 `packages/core/test` 下的用例（目录结构与
  `src/` 对齐）。
- **改一个已有形状**：这是破坏性变更，必须搜全仓（`git grep "@nide/core/contracts/<域>"`），
  并在 PR 描述里列出所有被改的调用点。

## 写法

- 常量命名：频道表 `XXX_CHANNELS`，argv 前缀 `XXX_ARG_PREFIX`，错误码 `XXX_ERROR_CODES`。
- 纯函数一律**不抛异常**，返回 `{ ok: true, ... } | { ok: false, reason }` —— 调用方要么
  在两端的 catch 里写不同的话，要么就得猜。
- 类型与实现分开放：`contracts/` 只放 `type` 与常量，`domain/` 才放函数。

## 检查

```bash
pnpm vitest run packages/core
pnpm lint:imports
```

