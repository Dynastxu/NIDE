/**
 * `@nide/log` 的唯一入口 —— **只导出平台中立的部分**。
 *
 * host 半（`@nide/log/host`）会 import `node:fs`，绝不能被渲染进程通过根入口带进去；
 * client 半在 `@nide/log/client`。这是"根入口保持中立"的具体做法。
 */
export * from './message.ts'
export * from './exporters/console.ts'
