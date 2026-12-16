/**
 * `@nide/editor` 的 client 半。
 *
 * 只导出可复用的模板与类型；Monaco 本体由模板挂载后的动态 import 加载（ADR 0030）。
 */
export { MonacoEditor, type MonacoEditorProps } from './MonacoEditor.tsx'
