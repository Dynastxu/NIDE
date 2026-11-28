# packages/kernel

**宿主运行时的契约。只有类型，没有实现**（ADR 0020）。

## 职责

| 导出 | 作用 |
| --- | --- |
| `HostEnvironment` | 启动时填好的环境：`home` / `profileDir` / `userDataDir` / `appRoot` |
| `RpcFacade` / `RpcHandler(s)` | 能力包看到的 RPC 注册表形状（注册 / 注销） |
| `ShellFacade` | 反向桥：host 调 `safeStorage` / `nativeTheme` / 系统对话框 |
| `NideContext` | `Context` + `rpc` + `hostEnv` + `shell`，能力包 `apply` 的参数类型 |
| `HostPlugin` | 宿主能力的插件形状（`{ name, inject?, apply(ctx: NideContext) }`） |

## 边界

- **不放实现**。`RpcRegistry`、`ShellBridge`、MessagePort 协议都在 bootstrap
  （`apps/desktop/src/host/kernel/`）——谁创建 ctx、谁安装服务，谁持有实现。
- **不做全局 Context 增强**。不往 `declare module '@deepseek-ai/cordis'` 里塞
  `rpc` / `hostEnv`，否则渲染进程那棵树也会被类型系统说成有 `rpc`（它没有）。
  能力包只增强**自己的**服务（`ctx.project` 之类）。
- **不参与装配**：不导出 `apply`，不进 host 的 rows。
- 依赖：只有 `@deepseek-ai/cordis`（只用于类型）。不需要 `core`：这里的接口不引用跨进程形状。

## 为什么它必须单独成包

`NideContext extends Context` 必须 import cordis；`core` 零依赖不能放，`apps` 能力包不许
import。所以"三个 ctx 扩展 + 上下文类型"需要一个能被所有能力包 import 的唯一归属。

