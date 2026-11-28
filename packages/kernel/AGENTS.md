# AGENTS.md — packages/kernel

1. **只放契约**：类型、接口、常量。放不下 `RpcRegistry`、`ShellBridge`、MessagePort 协议 ——
   那些属于 bootstrap；搬进来就退回旧仓库"内核什么都装"的形态。
2. **增强目标是 `cordis` 的 `Context`**，能力包也增强同一个目标。kernel 只被 host 侧引入，
   所以渲染进程那棵树不会凭空多出 `rpc` / `hostEnv`。
3. **import 一律写 `cordis`**，不写 `@deepseek-ai/cordis`。换实现只改
   `pnpm-workspace.yaml` 的 catalog 一行；写死真名就把这条路断了。
4. `cordis` 只做 `import type`。这个包没有运行时行为，import 运行时值说明放错了东西。
5. **能力包导出用 `HostPlugin`，不要用 Cordis 的 `Plugin`**：后者的 `inject` 是
   `Inject<Dict>` = `(string | number)[]`，拼错不报错；前者把它收窄成 `keyof Context`
   （增强后即合法服务名）。
6. 接口要窄：只描述能力包**用得到**的成员。`RpcFacade` 故意没有 `invoke`（调用是宿主内部的事）。
7. 改这里的接口 = 改所有宿主能力的 `apply` 签名，属于破坏性变更：先写 ADR，再动。
8. 依赖只允许 `cordis`。出现第二个依赖，先问"这真的是所有宿主能力都要的契约吗"。
