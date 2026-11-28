# AGENTS.md — packages/kernel

1. **只放契约**：类型、接口、常量。放不下 `RpcRegistry`、`ShellBridge`、MessagePort 协议 ——
   那些属于 bootstrap；搬进来就退回旧仓库"内核什么都装"的形态。
2. **不做全局 Context 增强**。能力包增强的是本包的 `NideServices` / `NideContext`
   （`declare module '@nide/kernel/context'`），不是 cordis 的 `Context`。这样 cordis 只出现在这一个包里。
3. `@deepseek-ai/cordis` 只做 `import type`。这个包没有运行时行为，import 运行时值说明放错了东西。
4. 接口要窄：只描述能力包**用得到**的成员。`RpcFacade` 故意没有 `invoke`（调用是宿主内部的事）。
5. 改这里的接口 = 改所有宿主能力的 `apply` 签名，属于破坏性变更：先写 ADR，再动。
6. 依赖只允许 cordis（类型）。出现第二个依赖，先问"这真的是所有宿主能力都要的契约吗"。


