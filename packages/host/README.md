# packages/host

**宿主运行时。** 一个包，一个服务 `ctx.host`（ADR 0021）：

```ts
ctx.host = {
  env: { home, profileDir, userDataDir, appRoot, isDev },   // 路径
  rpc: RpcRegistry                                          // 渲染进程调宿主方法的注册表
}
```

所有宿主能力都 `inject: ['host']`，不再各自算路径、各自开通道。

## 结构

| 文件 | 内容 |
| --- | --- |
| `src/env.ts` | `resolveHostEnvironment(input)`：纯函数，算路径（不建目录、不读环境变量） |
| `src/rpc.ts` | `RpcRegistry`：注册 / 注销 / 收帧分发；端口由配置注入，可用假端口单测 |
| `src/host/index.ts` | 插件：`declare module 'cordis' { interface Context { host } }` + `provide('host', …)` |
| `src/index.ts` | 只给宿主侧用（`env.ts` 引了 `node:path`，渲染进程不要 import） |

## 规则

- **谁提供，谁声明**：`ctx.host` 的类型只在这里声明；消费者不自己写形状。
- **静态数据走配置，活对象走服务**：路径可以作为插件配置传；RPC 注册表是运行期对象。
- **bootstrap 只启动**：它知道 Electron 的 userData 与应用根，所以把路径和端口作为
  `ctx.plugin(host, { env, port })` 的配置传进来，自己不做 `provide`。

## 边界

- 不碰业务：不读项目、不解析章节。
- 不 import `apps`、不 import 任何能力包。
- RPC 只做分发，不做权限判断（权限在 `plugins` 能力里按 `nide.plugin.permissions` 做）。
- 未来 `shell`（反桥）也放这里；如果它的权限/生命周期与 `env`/`rpc` 差很多，再拆包。

## 入口

```ts
import { resolveHostEnvironment, RpcRegistry } from '@nide/host'
import hostPlugin from '@nide/host/host'
```
