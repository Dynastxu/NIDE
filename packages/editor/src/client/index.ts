/**
 * `@nide/editor` 的 client 半。
 *
 * - `MonacoEditor`：可复用的 Monaco 外壳（不读文件）；
 * - `EditorFileView`：打开 / 编辑 / 保存一个项目内文本文件（通过 `editor` RPC）。
 */
export { MonacoEditor, preloadMonaco, type MonacoEditorProps } from './MonacoEditor.tsx'
export { EditorFileView, type EditorFileViewProps } from './EditorFileView.tsx'
