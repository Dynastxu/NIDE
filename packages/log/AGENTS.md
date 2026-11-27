# AGENTS.md — packages/log

1. **不 import cordis**。这个包只需要 `ctx.logger.exporter` 与 `ctx.hostEnv.userDataDir`，
   用结构化类型描述即可；等第一个 `ctx.provide` 的宿主能力落地再统一。
2. **根入口必须保持中立**：`src/index.ts` 不许 import `node:*`，否则渲染进程一旦 import
   `@nide/log` 就会把 `fs` 拖进 bundle。文件与 host 逻辑只放 `src/host`、`src/exporters/file.ts`。
3. **日志不能把应用搞崩**：任何写盘 / 序列化失败都吞掉并只警告一次。
4. **日志里不许出现密钥**；`secrets` 的返回值本来就是掩码，但调用方也要自觉。
5. 行格式改 `core` 的 `formatLogLine`，不在这里拼字符串（三进程必须一致）。
6. 新增 exporter 时先问：它需要平台能力吗？需要就放 host 或单独子路径，不要污染根入口。
