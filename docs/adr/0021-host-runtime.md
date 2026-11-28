# ADR 0021 — `host`：宿主运行时（环境 + RPC），取代 `kernel`

- 状态：已采纳（取代 [0020](0020-kernel-contract.md)）
- 日期：2026-11-28

## 背景

能力包需要两样宿主侧的东西：

1. **路径**：日志写哪、插件存哪、项目在哪；
2. **通道**：把方法暴露给渲染进程（`project.list` 之类）。

之前为此造了 `kernel`：既转出 cordis、又放 ctx 扩展、又装 RPC 注册表。结果是——

- 它成了 `cordis` 的第三层包装（DSH / knockknock 都没有这一层）；
- 三个 ctx 扩展（rpc / hostEnv / shell）没有清晰归属，反复改了三版；
- `hostEnv` 在 `log` 里只被用来取一个字符串，却要占一个"服务"概念。

## 选项

1. **bootstrap 直接 `provide`**：启动代码里 provide 三个对象。代价是"谁提供谁声明"没有归属，
   能力包看不到 bootstrap 的增强（它不能被 import）。
2. **`host-env` + `host-rpc` 两个包**：职责最单一，但两个包都只有 100 来行，
   而且永远一起出现。
3. **一个 `host` 包**：`ctx.host = { env, rpc }`，一个服务、一次 provide、一处声明。
   `shell` 将来要的话也放进来（它同样是"运行时基础设施"）。

## 结论

选 **3**。

```
packages/host/src/
  env.ts         resolveHostEnvironment()：纯函数，算路径（node:path）
  rpc.ts         RpcRegistry：注册 / 注销 / 收帧分发（端口从配置注入）
  host/index.ts  declare module 'cordis' { interface Context { host: HostServices } }
                 apply(ctx, { env, port }) → ctx.provide('host', { env, rpc })
```

三条规则：

- **谁提供，谁声明**：`ctx.host` 的类型由 `host` 包声明；消费者只 `inject: ['host']`，
  不自己写形状。这跟 DSH / knockknock 的做法一致（每个包 `declare module 'cordis'`）。
- **bootstrap 只启动**：`new Context()`、把 Electron 给的 port 与路径作为**插件配置**传进来，
  然后按清单挂能力。它不再 `provide` 任何东西。
- **静态数据走配置，活对象走服务**：路径可以是配置（可序列化）；RPC 注册表是运行期对象，
  所以是服务。

## 后果

- 删掉 `kernel` 包（ADR 0020 作废）；包数不变（30 个包 + 1 个应用）。
- `log` 改成 `inject: ['host']`，用 `ctx.host.env.userDataDir`，不再自己声明 `hostEnv`。
- `project` 之后的能力统一写成：`inject: ['host']` + 自己的 `declare module`。
- `host` 依赖 `core`（RPC 帧契约）与 `cordis`（类型）。

## 何时重看

- RPC 需要换传输（WebSocket / IPC 而不是 MessagePort）→ 把 `rpc.ts` 拆成独立包，
  `host` 只保留 `env`。
- `shell`（反桥）落地时，如果它需要的权限/生命周期与 `env`/`rpc` 差很多 → 单独成包，
  不要为了"少一个包"硬塞进来。
- Electron 之外的前端（cli / headless）需要不同的 `host` 形状 → 拆 `host-host` / `host-cli`。
