# packages/log

**日志能力。** 两个半：host 半装「控制台 + 普通日志文件 + crash 日志」，client 半装
「控制台 + 可注入出口」。格式化本身在 `core`（`formatLogLine`），这里只决定
"写到哪、写多少"（ADR 0016）。

## 结构

| 文件 | 内容 |
| --- | --- |
| `src/message.ts` | `LogMessageLike` / `LogExporter`（Cordis 类型的最小子集）、阈值判断、参数拼行 |
| `src/exporters/console.ts` | 控制台 exporter（可换 `sink`，测试与渲染进程都用它） |
| `src/exporters/file.ts` | 普通日志文件：**按启动时间戳**分文件，按**文件数**保留 |
| `src/crash.ts` | crash 日志：`crash-<启动时间戳>.log` + `installCrashHandlers` |
| `src/host/index.ts` | host 插件：读 `NIDE_LOG_LEVEL` / `NIDE_LOG_KEEP`，装 console + 文件 + crash |
| `src/client/index.ts` | client 插件：装 console，可选 `sink`（等 preload 建好后接上 IPC） |
| `src/index.ts` | **只导出平台中立的部分**；`node:fs` 不许从这里被带进渲染进程 |

## 落盘

```
<userData>/logs/
  nide-20261128-001430.log    本次运行的日志（启动时间戳）
  crash-20261128-001430.log   本次运行的崩溃日志（未捕获异常 / 未处理 rejection）
```

- **按启动时间戳**分文件：同一天启动两次不会混在一个文件里。
- **按文件数保留**（默认各 20 个，`NIDE_LOG_KEEP` 可覆盖），不是按天。
- 写盘失败不会抛错——日志自己不能把应用搞崩。

## 边界

- 依赖：只有 `core`。**不 import cordis**：这里用结构化类型描述 `ctx.logger` /
  `ctx.hostEnv`，运行时就是 Cordis 的 Context（第一个需要 `ctx.provide` 的宿主能力落地时
  再统一成 `NideContext`）。
- 不碰业务：不解析配置、不管偏好存哪（等 `preferences`）。
- 日志里**不许打印密钥**。

## 入口

```ts
import { createConsoleExporter, renderLine } from '@nide/log'
import { createLogHostPlugin } from '@nide/log/host'
import { createLogClientPlugin } from '@nide/log/client'
import { createCrashLog, installCrashHandlers } from '@nide/log/crash'
```
