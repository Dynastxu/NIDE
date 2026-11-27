# packages/log

**日志能力。** 两个半：host 半装「控制台 + 文件」，client 半装「控制台 + 可注入出口」。
格式化本身在 `core`（`formatLogLine`），这里只决定"写到哪、写多少"（ADR 0016）。

## 结构

| 文件 | 内容 |
| --- | --- |
| `src/message.ts` | `LogMessageLike` / `LogExporter`（Cordis 类型的最小子集）、阈值判断、参数拼行 |
| `src/exporters/console.ts` | 控制台 exporter（可换 `sink`，测试与渲染进程都用它） |
| `src/exporters/file.ts` | 文件 exporter：按天分文件、保留 7 天、写盘失败只警告一次 |
| `src/host/index.ts` | host 插件：读 `NIDE_LOG_LEVEL`，装 console + file |
| `src/client/index.ts` | client 插件：装 console，可选 `sink`（等 preload 建好后接上 IPC） |
| `src/index.ts` | **只导出平台中立的部分**；`node:fs` 不许从这里被带进渲染进程 |

## 边界

- 依赖：只有 `core`。**不 import cordis**：这里用结构化类型描述 `ctx.logger` /
  `ctx.hostEnv`，运行时就是 Cordis 的 Context（第一个需要 `ctx.provide` 的宿主能力落地时
  再统一成 `NideContext`）。
- 不碰业务：不解析配置、不管偏好存哪（等 `preferences`）。
- 日志里**不许打印密钥**。

## 落地位置

`<userData>/logs/nide-YYYYMMDD.log`，保留 7 天；更早的按文件名日期删掉。
写盘失败不会抛错——日志自己不能把应用搞崩。

## 入口

```ts
import { createConsoleExporter, renderLine } from '@nide/log'
import logHostPlugin from '@nide/log/host'
import { createLogClientPlugin } from '@nide/log/client'
```
