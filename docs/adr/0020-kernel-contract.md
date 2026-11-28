# ADR 0020 — `kernel`（已废弃）

- 状态：**已废弃**，由 [0021](0021-host-runtime.md) 取代
- 日期：2026-11-28

这一页保留只为记录一次失败的设计：曾经想用一个 `kernel` 包同时承担

- 转出 cordis（"换实现只改一处"），
- 承载三个 ctx 扩展（`rpc` / `hostEnv` / `shell`），
- 收窄 `HostPlugin.inject`。

结果是它变成了 cordis 的第三层包装：能力包既不能直接写 `declare module 'cordis'`（DSH /
knockknock 都是这么写的），`hostEnv` 又只被用来送一个字符串。

## 为什么放弃

1. **cordis 不需要中间层**：谁提供，谁在自己的包里 `declare module 'cordis'` 即可。
2. **"可替换"不该靠门面**：门面只覆盖转出，覆盖不了类型与增强，接缝会裂成两处；
   真要换实现，改依赖 + 适配一处（见 0021 的 `host` 包）。
3. **减少概念**：三个服务并成 `ctx.host = { env, rpc }`，不再需要"rpc / hostEnv / shell"三个名字。

## 现在怎么做

见 [0021](0021-host-runtime.md)：`packages/host` 提供 `ctx.host`；bootstrap 只 `new Context()`
并按清单挂插件；能力包只 `inject: ['host']`。
