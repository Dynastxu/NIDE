# AGENTS.md — packages/editor

1. **Monaco 只在这里 import。** 别的包要用编辑器，依赖 `@nide/editor` 的模板，不许直接依赖
   `monaco-editor` 或把 Monaco 的类型漏进调用方（ADR 0030）。
2. **不经过 CDN / loader。** 不引入 `@monaco-editor/loader`、`@monaco-editor/react`；worker 用
   Vite `?worker` 本地导入，运行时零外链。
3. **Monaco 必须按需加载。** 模块顶层不许静态 import `monaco-editor`；只在模板挂载后的
   动态 import 里加载，保证欢迎 / 设置 / 错误窗口不下载它。
4. **本包不碰数据和会话。** 不 import `project` / `sdk` / `node:*`；不读文件、不调 RPC、
   不做脏标记和保存。调用方给 `value` / `onChange`，按需自己持久化。
5. 对外只导出模板与 props 类型（`defineTemplate`，插槽只收模板）；JSDoc 写清默认值与
   受控同步的约定。
6. 主题与 NLS：现在只有内建 `vs-dark`、英文内建界面文案。做中文 NLS 必须在 monaco 被
   **求值之前**设全局，别等 import 之后（旧实现踩过）。
