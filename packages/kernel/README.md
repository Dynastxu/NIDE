# packages/kernel

**宿主运行时的契约。只有类型，没有实现**（ADR 0020）。

`cordis` 是**别名**：`pnpm-workspace.yaml` 的 catalog 把它指向
`npm:@deepseek-ai/cordis@4.1.0`。所以代码里一律 `import ... from 'cordis'`，
**换实现只改 catalog 那一行**。

## 职责

| 导出 | 作用 |
| --- | --- |
| `HostEnvironment` | 启动时填好的环境：`home` / `profileDir` / `userDataDir` / `appRoot` |
| `RpcFacade` / `RpcHandler(s)` | 能力包看到的 RPC 注册表形状（注册 / 注销） |
| `ShellFacade` | 反向桥：host 调 `safeStorage` / `nativeTheme` / 系统对话框 |
| `NideContext` | 增强后的 `Context`（等价于 `Context`，只是为了读起来直白） |
| `HostPlugin` | 宿主能力形状；`inject` 收窄成 `keyof Context`，拼错会报错（Cordis 自己的 `Plugin.inject` 是 `string[]`，不报） |

## 边界

- **不放实现**。`RpcRegistry`、`ShellBridge`、MessagePort 协议都在 bootstrap
  （`apps/desktop/src/host/kernel/`）——谁创建 ctx、谁安装服务，谁持有实现。
- **增强目标是 `cordis` 的 `Context`**，能力包也用同一个目标增强自己的服务：

  ```ts
  declare module 'cordis' {
    interface Context { project: ProjectService }
  }
  ```

  增强只对**引入了 kernel 的编译单元**生效（host 侧）。渲染进程不依赖 kernel，
  所以它那棵树不会凭空多出 `rpc` / `hostEnv`。
- **不参与装配**：不导出 `apply`，不进 host 的 rows。
- 依赖：只有 `cordis`（类型用途）。

## 为什么它必须单独成包

三个宿主专属服务（rpc / hostEnv / shell）的类型与增强只能写一份，而它必须能被所有
能力包 import：`core` 零依赖不能放，`apps` 能力包不许 import。kernel 就是那个唯一归属。
