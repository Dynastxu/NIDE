/**
 * `@nide/host` 的唯一入口。
 *
 * 只给宿主侧用：`env.ts` 引了 `node:path`，渲染进程不要 import 这个包。
 */
export * from './env.ts'
export * from './rpc.ts'
export * from './host/index.ts'
