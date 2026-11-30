/**
 * 客户端花名册（生成物见 `roster.generated.ts`）。
 *
 * 只做转发：内置窗口的"id → 界面组件"由 `pnpm gen:client-roster` 从各窗口包的
 * `package.json` 生成。壳不认识任何具体窗口 id（ADR 0010）。
 */
export { BUILTIN_WINDOW_VIEWS } from './roster.generated.ts'
export type { WindowView } from './roster.types.ts'
