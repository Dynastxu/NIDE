/**
 * `@nide/core` 的唯一入口。
 *
 * 子路径也可以直接引（`@nide/core/contracts/window.ts`）——`exports` 是 `./*`。
 * 这里再列一遍，是为了让"这个包到底有什么"在 IDE 里一眼可见。
 */
export * from './contracts/window.ts'
export * from './contracts/host-rpc.ts'
export * from './domain/project.ts'
export * from './log/format.ts'
