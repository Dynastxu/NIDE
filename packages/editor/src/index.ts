/**
 * `@nide/editor` 的包根入口（给 `@nide/editor` 别名与测试用）。
 *
 * 只转出 client 半；宿主半从 `@nide/editor/host` 进（它引 `node:fs`，不能进渲染进程）。
 */
export { MonacoEditor, type MonacoEditorProps } from './client/MonacoEditor.tsx'
export { EditorFileView, type EditorFileViewProps } from './client/EditorFileView.tsx'
