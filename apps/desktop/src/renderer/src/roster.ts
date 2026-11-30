/**
 * 客户端花名册（生成物见 `roster.generated.ts`）。
 *
 * 这里只做转发：窗口 id → 界面组件的映射由 `pnpm gen:client-roster` 从各窗口包的
 * `package.json` 生成，壳里不出现任何具体窗口 id（ADR 0010）。
 */
export { CLIENT_WINDOWS } from './roster.generated.ts'
export type { WindowView } from './roster.types.ts'
