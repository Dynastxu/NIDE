# ADR 0020 — `kernel`：宿主运行时的**契约**库

- 状态：已采纳（细化 [0009](0009-everything-is-a-plugin.md)）
- 日期：2026-11-28

## 背景

第一个宿主能力 `project` 要做两件 Cordis 语义的事：

```ts
apply(ctx) {
  ctx.provide('project', service)
  ctx.rpc.register('project', handlers)
}
```

`ctx.rpc` / `ctx.hostEnv` / `ctx.shell` 不是 Cordis 自带成员，是我们自己的扩展。要让它有
类型，就必须 `import type { Context } from '@deepseek-ai/cordis'` 再 `declare module`。

这个"ctx 扩展类型"放哪？

| 候选 | 为什么不行 |
| --- | --- |
| `core` | core 的规则是**零依赖**（连 `import type` 都不许指向别的包），它不能 import cordis |
| `apps/desktop` | 能力包不许 import bootstrap（0009），否则 host 的启动代码会漏进每个能力包 |
| 每个能力包各写一份 | `ctx.rpc` / `ctx.hostEnv` 被声明多次；TS 要求同名成员类型完全相同，两份必然漂移 |

## 选项

1. **放宽 core 的零依赖**：最快；但 core 就不是"三进程公共根"，依赖会扩散到每个进程。
2. **在 apps 里声明、能力包靠结构化类型**：没有共享类型，`ctx.project` 之类的增强没法写。
3. **新建 `kernel` 库包**：只放宿主运行时的契约。
4. **每个能力包自己声明**：重复 + 漂移（见上表）。

## 结论

选 **3**，但有一条硬边界：

> `kernel` **只放契约，不放实现**。

```
packages/kernel/src/
  context.ts   HostEnvironment / RpcFacade / ShellFacade / NideContext / HostPlugin
  index.ts     重导出
```

`RpcRegistry`（注册表实现）、`ShellBridge`（双向桥实现）、MessagePort 协议**全部留在
bootstrap**（`apps/desktop/src/host/kernel/`）。谁创建 ctx、谁安装服务，谁持有实现——
能力包只需要"`ctx.rpc.register` 长什么样"。

另外两条：

- **cordis 是别名**：`pnpm-workspace.yaml` 的 catalog 写
  `cordis: npm:@deepseek-ai/cordis@4.1.0`，代码一律 `import ... from 'cordis'`。
  **换实现只改这一行**，所有包（含能力包）一行都不用动。
- **增强目标是 `cordis` 的 `Context`**，能力包也用同一个目标增强自己的服务：
  `declare module 'cordis' { interface Context { project: ProjectService } }`。
- **`inject` 的校验放在 `HostPlugin` 里**：Cordis 自己的 `Plugin.inject` 是
  `Inject<Dict>` = `(string|number)[]`，拼错不报错；`HostPlugin` 把它收窄成
  `keyof Context`，于是 `inject: ['projectt']` 会被挡住，而增强过的 `project` 自动合法
  —— **不需要再维护一份服务名表**。
- 增强只在**引入了 kernel 的编译单元**里生效（host 侧）；渲染进程不依赖 kernel，
  那棵树不会凭空多出 `rpc` / `hostEnv`。
- `kernel` 是**库**不是插件：不导出 `apply`，不参与装配，不进 host 的 rows。

## 后果

- 包数 +1（**32 个包 + 1 个应用**）。能力包依赖 `core` + `kernel`。
- `@deepseek-ai/cordis` 作为 `kernel` 的依赖（类型用途），从这一步开始出现在依赖树里。
- 新增一个宿主能力时：`apply(ctx: NideContext)`，自己 `declare module` 增强自己的服务。
- 包 AGENTS 里写死"不许把实现搬进 kernel"，防止它长回旧仓库那种"内核什么都装"。

## 何时重看

- 有人往 `kernel` 里放 `RpcRegistry` / `ShellBridge` / IPC 实现 → 停，那属于 bootstrap。
- 出现第二个前端（cli / headless）需要**不同的** ctx 契约 → 拆成 `kernel-host` / `kernel-cli`，
  而不是让一个包同时服务两种入口。
- Cordis 自己开始提供类型化的服务注册（不需要 `declare module`）→ 删掉增强，kernel 只剩
  `HostEnvironment` 这类纯接口。



