# packages/editor

**文本编辑器。** 把 Monaco 本地 vendored 进来，提供一个可复用的 `MonacoEditor` 模板
（ADR 0030）。只做"容器 + 编辑器实例"；不读文件、不调 RPC、不管保存与脏标记。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| `MonacoEditor` 模板（`value` / `language` / `readOnly` / `onChange` / `label`） | ✅ |
| Monaco 本地打包（`?worker` + 动态 chunk，无 CDN / loader） | ✅ |
| 工作台中间 `editor` 插槽挂上编辑一份空草稿的 Markdown 编辑器 | ✅ |
| 打开项目文件 / 保存 / 标签页 / 脏标记 | ⏸ 之后的编辑会话，不在本包 |
| Monaco 主题跟随宿主 token、NLS 语言切换、多语言 worker | ⏸ 现在只有内建 `vs-dark` 与英文 UI 文案 |

## 边界

- 依赖：`monaco-editor`（仅本包可以 import）、`react`、`@nide/ui-contracts`（`defineTemplate`）、
  `@nide/i18n`（加载/失败文案）。
- 不依赖 `project` / `sdk` / `ui`：其他窗口或面板要编辑器就把模板放进去，自己给内容与回调。
- Monaco 只在 `MonacoEditor` 挂载后动态 `import('./monaco-runtime.ts')`；模块顶层不 import monaco，
  所以只有挂载了编辑器的窗口才会下载那个 chunk。

## 入口

```ts
import { MonacoEditor, type MonacoEditorProps } from '@nide/editor/client'
```

```tsx
<MonacoEditor language="markdown" value={text} onChange={setText} />
```

## 怎么验证

- `pnpm vitest run packages/editor`：模板在未挂载前是 loading 状态（不触碰 DOM / Monaco）。
- `pnpm build` 后看 `out/renderer/assets/`：Monaco 是单独的大 chunk 与 worker 文件，
  欢迎 / 设置窗口的入口 chunk 不含它。手动：`pnpm dev` 打开项目进工作台，中间应出现
  带行号的深色 Markdown 编辑器，可以输入、选择、撤销。
