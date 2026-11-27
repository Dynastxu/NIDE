# ADR 0016 — 日志：用 Cordis 核心的 ctx.logger，不引 logger-console

- 状态：已采纳
- 日期：2026-11-27

## 背景

三个进程都要日志：host（Node）、主进程（Electron，没有 Cordis 树）、渲染进程（浏览器，
没有 fs）。需求是：

1. 开发时控制台能看清（级别、时间、来源）；
2. 用户机器上要有文件，报障时能拿到；
3. 三个进程格式一致，否则同一件事在日志里像两件事。

旧实现用 `electron-log`：能用，但它把"写到哪"绑在 Electron 上，host 独立运行
（`pnpm host:dev`）时用不了。

## 选项

1. **用 `@deepseek-ai/cordis-plugin-logger-console`**：现成，支持颜色/时间/级别/标签。
   代价：只做控制台，不管文件；拖 `@deepseek-ai/schemastery`（配置 schema）与
   `supports-color`；而且它属于 `cordis-plugin-*`，正撞 ADR 0013 的禁令。
2. **自己写 exporter**（约 40 行）：基于 Cordis 核心的 `ctx.logger`（`Exporter` 接口就是
   `export(message)`），格式化函数放 `core`，三个进程共用；文件落地自己做。
3. **继续用 `electron-log`**：只覆盖 Electron 内的进程，host 独立运行没有。

## 结论

选 **2**。`ctx.logger` 是 Cordis 核心（不是插件包），本身已经提供级别、scope、格式化钩子
（`Formatter`）与 `exporter()` 注册点 —— 我们要补的只是"落到控制台和文件"的策略。

### 分工

| 位置 | 用什么 | 做什么 |
| --- | --- | --- |
| `core` | 纯函数 | `LogLevel`、`formatLogLine(message)`（级别 + 时间 + scope + 文本） |
| `log`（host 半） | Cordis 插件 | console exporter + 普通日志文件 + **crash 日志**；提供 `ctx.log` 的出口 |
| `log`（client 半） | Cordis 插件 | console exporter + 把消息经 IPC 交给主进程写盘（渲染进程没有 fs） |
| 主进程 | `core` 的 `formatLogLine` + 自己的写盘（约 20 行） | 主进程没有 Cordis 树，不能当插件；但格式化是共享的 |
| `preferences` | 字段 | `logLevel`（默认 `info`）；开发时 `NIDE_LOG_LEVEL` 覆盖 |

### 落盘规则

- **文件名用进程启动时间戳**，不是日期：`nide-YYYYMMDD-HHmmss.log`。按天分文件时，同一天
  启动多次会把几次运行的日志混在一起，排障时分不清哪段属于哪次启动。
- **crash 日志单独一个文件**：`crash-YYYYMMDD-HHmmss.log`，只收未捕获异常与未处理的
  rejection（带完整堆栈）。混进普通日志会被 info/debug 淹没。
- **按文件数保留**，不是按天数：默认各保留 20 个，`NIDE_LOG_KEEP` 可覆盖。按天保留在
  "一天启动五十次"或"一周没打开"两种情况下都不合理。
- 目录统一 `<userData>/logs/`；写盘失败一律吞掉并只警告一次，崩溃路径里不能再抛错。

### 规则

- 业务代码只用 `ctx.log` / `ctx.logger`，**不许直接 `console.*`**（唯一例外：bootstrap
  在日志装好之前的失败路径）。
- 日志里**不许打印密钥**；`secrets` 的返回值天然是掩码，但调用方仍要自觉。
- 根入口只导出平台中立的部分；`node:fs` 只能出现在 `@nide/log/host` 与 `@nide/log/crash`。

## 后果

- 包数 +1（`log`）。
- 不新增依赖；`js-yaml` 已经从装配里删掉，也不需要 `schemastery`。
- `pnpm host:dev` 与打包版用同一套格式与同一份文件写入逻辑。
- 将来要结构化日志（JSON 行）或远程上报，加一个 **exporter** 即可，不用换包 ——
  `Exporter` 接口本来就是多实现的设计。

## 何时重看

- 需要日志检索/上报（例如 OTel）→ 加 exporter，仍然不换包。
- Cordis 核心提供内置的 console/file exporter → 删掉 `log` 里的实现，只留配置。
