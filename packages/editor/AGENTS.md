# AGENTS.md — packages/editor

1. **Monaco 只经 `@nide/monaco` 进来，且只在本包 import。** `@nide/monaco` 是 vendored 工作区包
   （`vendor/monaco`，原名 `monaco-editor`，同一份上游 ESM）；别的包要用编辑器就依赖
   `@nide/editor` 的模板，不许直接依赖 `@nide/monaco` 或 npm 的 `monaco-editor`（ADR 0030）。
2. **不经过 CDN / loader。** 不引入 `@monaco-editor/loader`、`@monaco-editor/react`；worker 用
   Vite `?worker` 本地导入，运行时零外链。
3. **Monaco 必须按需加载。** 模块顶层不许静态 import `@nide/monaco`；只能在动态 import
   （`monaco-runtime.ts`）里加载：`MonacoEditor` 挂载时、`EditorFileView` 打开文件时（与
   `editor.read` 并行）、工作台空闲时调 `preloadMonaco()` 预加载（不创建实例）。欢迎 / 设置 /
   错误窗口不下载它。
4. **读写文件归本包（host + client，ADR 0031）。** 只有 `src/host` 碰 `node:fs`；RPC 命名空间
   `editor`：`read` / `write`，只允许当前项目根内的 UTF-8 文本，越界 / 无项目 / 失败都返回
   `{ ok:false, reason }`，不抛给界面。client 不直接碰 `fs`，只通过 RPC 读写。
5. **不解析项目结构。** 章节 / 卷 / 图鉴 / 线索的结构归 `project`；这里只按路径读写文本。
   也不管标签栏布局（`@nide/ui` 的 `TabView` 与工作台）。
6. 对外导出模板与类型（`defineTemplate`，插槽只收模板）；JSDoc 写清默认值与受控约定。
7. 主题与 NLS：现在只有内建 `vs-dark`、英文内建界面文案。做中文 NLS 必须在 monaco 被求值
   之前设全局，别等 import 之后（旧实现踩过）。
