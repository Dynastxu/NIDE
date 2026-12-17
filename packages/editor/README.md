# packages/editor

**文本编辑器（host + client）。** 把 Monaco 本地 vendored（`vendor/monaco` → `@nide/monaco`）
提供可复用的 `MonacoEditor` 模板；自己拥有**文本文件读写**与编辑器文件视图（ADR 0030 /
ADR 0031）。不解析项目结构、不管标签页外壳。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| host：`editorPlugin` 注册 RPC `editor.read(path)` / `editor.write(path, text)`（仅当前项目根内 UTF-8 文本；越界/无项目/读写失败返回 `{ ok:false, reason }`） | ✅ |
| client：`MonacoEditor`（`value` / `language` / `readOnly` / `onChange` / `onSave` / `label`）；导出 `preloadMonaco()` 供空闲 / 打开文件时预加载运行时 chunk（不创建编辑器） | ✅ |
| client：`EditorFileView`（挂载读文件 → Monaco 编辑 → `Ctrl/Cmd+S` 写回；不渲染状态条 / 保存按钮；通过 `onDirtyChange` 上报未保存状态；保存失败在右上角内联提示） | ✅ |
| Monaco 本地 vendored：`@nide/monaco`（`vendor/monaco`，仅编辑器内核 + Markdown 高亮 + editor worker，动态 chunk） | ✅ |
| 标签页外壳（`TabView`）在 `@nide/ui`，由 `WorkbenchView` 组合 | ✅ |
| 主题跟随宿主 token、NLS 语言切换、JSON/TS 等语言 worker、冲突检测 | ⏸（关闭前未保存确认在工作台：见 `packages/workbench`） |

## 边界

- 依赖：`@nide/monaco`（唯一 import Monaco 的地方）、`@nide/project`（host 端拿当前项目根；类型）、
  `@nide/sdk`、`@nide/i18n`、`@nide/ui-contracts`、`react`、`cordis`（host）。
- **不**解析项目结构（scan / 章节元数据归 `project`）；**不**管标签栏布局（归 `ui` 的 `TabView`
  与工作台）；不把文件读写放回 `project`。
- Monaco 动态 `import('./monaco-runtime.ts')`，模块顶层不 import monaco；工作台空闲时与
  `EditorFileView` 打开文件时（与 `editor.read` 并行）会提前调用 `preloadMonaco()` 预加载 chunk
  （不创建实例），`MonacoEditor` 挂载时真正 import。欢迎 / 设置 / 错误窗口不会下载那个 chunk。
- 开发模式：`electron.vite.config.ts` 对 `@nide/monaco` 加 alias + `optimizeDeps.include`
  （只预打包 `editor/editor.api` 与 Markdown 注册），避免首次打开逐模块请求 600+ 个 ESM 源文件；
  见 ADR 0030。
- 其他包要编辑器：依赖 `@nide/editor` 的 client 模板，别直接依赖 `@nide/monaco` 写另一个包装。

## 入口

```ts
import { MonacoEditor, EditorFileView } from '@nide/editor/client'
import editorPlugin from '@nide/editor/host'
```

```tsx
<MonacoEditor language="markdown" value={text} onChange={setText} />
<EditorFileView path={chapter.file} label={chapter.name} />
```

RPC（渲染进程）：`useHost().invoke('editor', 'read', path)` / `invoke('editor', 'write', path, text)`。

## 怎么验证

- `pnpm vitest run packages/editor`：MonacoEditor 挂载前 loading 态；`editor.read/write` 的项目内
  读写、相对路径、越界拒绝、无项目、非法输入。
- `pnpm build`：`out/renderer/assets/` 只有 `monaco-runtime-*.js`（约 5MB）、
  `monaco-runtime-*.css`、`editor.worker-*.js`、`markdown-*.js`，由 `@nide/monaco` 本地打包。
- `pnpm dev`：工作台左侧双击章节 → 中间出现标签页（icon + 标题 + ×）→ 编辑（标签的关闭
  icon 从 × 变成实心圆点表示未保存）→ `Ctrl+S` → 圆点变回 ×，磁盘文件内容随之变化；
  保存失败时编辑器右上角出现错误提示。
