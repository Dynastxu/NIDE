/**
 * 窗口视图的类型：直接复用 `@nide/ui` 的 `WindowView`。
 *
 * 保留这个文件是为了让生成物只依赖一个稳定的相对路径（`./roster.types.ts`），
 * 以后视图类型换位置时只改这里。
 */
export type { WindowView } from '@nide/ui-contracts'
