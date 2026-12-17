# ADR 0030 — vendor Monaco 作为文本编辑器

- 状态：已采纳
- 日期：2026-12-16
- 关联：ADR 0023（UI 栈：shadcn / Lucide）、ADR 0029（`project` 拥有结构化内容）、ADR 0027（业务包）
- 修订：vendored 位置改为仓库根 `vendor/monaco`，包名 `@nide/monaco`（见 `vendor/README.md`）；
  文件读写与标签页归 `@nide/editor`（ADR 0031）。

## 背景

工作台中间的主区一直是空的。小说 IDE 需要一个能编辑 Markdown 的文本编辑器：行号、选区、
查找、撤销重做、多光标、输入法这些基础能力不值得自己重写。旧实现用的是 Monaco。

接入 Monaco 有几条路：

1. **Loader / CDN**：`@monaco-editor/loader` 默认从 jsdelivr 拉 `loader.js`，或者用
   `@monaco-editor/react`（内部还是 loader）。离线打不开、版本随网络、CSP 要放宽。
   旧实现踩过：loader 被 CSP 拦下时 `init()` 以事件对象拒绝，界面只是一片空白。
2. **自己重写一个 textarea 编辑器**：语法高亮、选区、多光标、撤销栈全都要重做，不做。
3. **把 `monaco-editor` 作为 npm 依赖装进来，由 Vite 本地打包**（含 worker），
   运行时不访问网络。

选 3。用户要求 vendor Monaco。

## 结论

- 新增包 **`@nide/editor`**（目录 `packages/editor`，host + client）：client 提供
  `MonacoEditor`（纯外壳）与 `EditorFileView`（打开 / 编辑 / 保存一个文件）；host 提供
  `editor.read` / `editor.write`（ADR 0031）。
- **vendored**：**`vendor/monaco` 是上游 `microsoft/monaco-editor` 的 git subtree**，基于 tag
  **`v0.58.0`**（commit `a310cd1`，squash 接入），完整上游源码树保留在库里，便于 `git subtree pull`
  跟踪更新。上游 git 树不提交 `esm/` 构建产物，所以本地用上游构建脚本（`npm ci --ignore-scripts` →
  `npm run build-lsp` → `npm run build-monaco-editor`）从这棵源码树生成 `esm/` 到
  `vendor/monaco/esm/`。**`esm/` 是本地构建产物，不进 git**（`.gitignore` 忽略）；根脚本
  `scripts/ensure-monaco.mts` 负责生成：`pnpm install` 的 `postinstall` 自动调用，也可手动
  `pnpm ensure:monaco`，它按 `esm/.nide-build.json` 版本戳在缺失或上游版本变化时重建
  （`min/`、`dev/`、`out/` 都不进 git）。本地只把 `vendor/monaco/package.json` 的 `name` 改成
  **`@nide/monaco`**（其余上游 manifest 原样）；`pnpm-workspace.yaml` 不包含 `vendor/*`，
  `@nide/editor` 用 **`link:../../vendor/monaco`** 依赖它（pnpm 不安装被链接包的上游构建
  devDependencies），不再装 npm 上的 `monaco-editor`。
  更新步骤见 `vendor/README.md`。由 electron-vite 打进 `out/renderer`。
  **不用 `@monaco-editor/loader`、不用 `@monaco-editor/react`、运行时无 CDN**。
- worker 走 Vite 的 `?worker` 本地导入：`MonacoEnvironment.getWorker` 返回
  `new EditorWorker()`。没有远程 worker、没有外链资源。
- 模板 `MonacoEditor`（`defineTemplate`）属性：`value` / `language` / `readOnly` /
  `onChange` / `onSave` / `label`；自己管容器、创建/销毁编辑器、受控同步，不泄漏 monaco 类型到
  调用方（对外只暴露模板与 props 类型）。
- **Monaco 动态 import，不在任何模块顶层静态加载**（`import('./monaco-runtime.ts')`）：它单独成
  chunk，欢迎 / 设置 / 错误窗口不下载它。触发点有三处、都在工作台/编辑器内：工作台空闲时
  调 `preloadMonaco()` 预加载（`requestIdleCallback`，最迟 2 秒；不创建编辑器实例）；打开文件时
  `EditorFileView` 与 `editor.read` 并行预加载；`MonacoEditor` 挂载时真正 `import` 创建编辑器。
  预加载失败不抛错。只有 `@nide/editor` 自己 import `@nide/monaco`，别处不许直接依赖它。
- **开发模式预打包**：`@nide/monaco` 是 `link:` 链接包，Vite 默认不预打包，首次打开会逐个请求
  Monaco 的 600+ 个 ESM 源模块（实测 626 个请求 / 36.7MB 含 sourcemap）。`electron.vite.config.ts`
  里用 alias 把 `@nide/monaco/*` 指到 vendor 的 ESM 产物（等同其 `exports`），并
  `optimizeDeps.include` 只预打包 `editor/editor.api` 与 Markdown 注册；完整 `editor.main` 与
  其它语言仍不预打包、不加载。生产构建仍是一个懒加载的 `monaco-runtime` chunk。
- 主题先用 Monaco 内建 `vs-dark`（当前应用只有深色）。主题切换 / 语义 token 映射之后
  再做；Monaco 各语言 NLS 的按需切换这轮不做（界面只有内建 `en` 文案）。
- 工作台中间主区用 `@nide/ui` 的 `TabView` 标签页展示打开的文件：双击左侧文件以新标签
  打开（ADR 0031）；不再有空白草稿。

## 代价

- renderer 多一个几百 KB~数 MB 的按需 chunk，以及一个 worker 资产；构建时间变长。
- Monaco 自带一套编辑器 UI（右键菜单、查找框等），暂时是英文内建文案。
- `@nide/monaco` 只允许被 `@nide/editor` import（依赖写在自己 `package.json`）；`vendor/monaco`
  不参与 eslint / prettier，也不被我们的 tsconfig 直接 include（走它自带的 d.ts）。

## 何时重看

- 需要 JSON / TypeScript 等语言服务（它们要各自的 worker）时：给 `getWorker` 按 label
  返回对应 worker，别把所有 label 都塞给 editor worker。
- 需要主题跟随宿主语义 token、或切换语言到 zh-CN 时：先设 NLS 全局再求值 monaco。
- 编辑器会话（多标签、脏标记、保存确认）要跨窗口共享时，那是窗口 / 会话层的事，
  仍不塞回这个包。
