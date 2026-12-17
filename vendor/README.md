# vendor

`vendor/` 放 **vendored 的第三方包**：代码来自上游而不是我们写的。这里目前只有 `monaco/`。

| 目录 | 包名 | 上游 | 版本 |
| --- | --- | --- | --- |
| `monaco/` | `@nide/monaco` | [monaco-editor](https://github.com/microsoft/monaco-editor) | v0.58.0 |

## `@nide/monaco`

### 它就是上游仓库的 git subtree

- **`vendor/monaco` 是 `microsoft/monaco-editor` 的 git subtree**，基于上游 tag **`v0.58.0`**
  （commit `a310cd1f26fa78568172faa19d252c0c11b90256`），由
  `git subtree add --prefix=vendor/monaco https://github.com/microsoft/monaco-editor.git v0.58.0 --squash`
  接入。完整上游源码树都在这里（`src/`、`build/`、`website/`、`samples/`、`monaco-lsp-client/` …），
  以后可以 `git subtree pull` 跟上游更新。
- **本地没有改上游源码。**

### 本地改动只有两处

1. **`vendor/monaco/esm/` 是本地构建产物，不进 git**（上游 git 树不提交构建产物；
   `.gitignore` 忽略整个 `vendor/monaco/esm/`）。它由根脚本 **`scripts/ensure-monaco.mts`** 用上游
   自己的构建脚本从这棵源码树生成：

   - `npm ci --ignore-scripts`（上游 47 个构建 devDependencies）；
   - `npm run build-lsp`（monaco-lsp-client）；
   - `npm run build-monaco-editor`（rollup 构建 ESM + AMD/min/dev，输出 `out/monaco-editor/`）；
   - 把 `out/monaco-editor/esm/` 拷到 `vendor/monaco/esm/`，并写版本戳 `esm/.nide-build.json`
     （`version` / `vscodeRef`，有它才能在升级后自动重建）。
   - **`pnpm install` 的 `postinstall` 会自动调用它**；也可以手动 `pnpm ensure:monaco`。每次都会
     比较版本戳与 `vendor/monaco/package.json`：一致就跳过；缺失或版本变了才重新构建（需要网络取
     上游构建依赖，首次约几分钟）。`out/`、`min/`、`dev/`、`node_modules/` 都不提交，`esm/`
     里只有编辑器运行时需要的 ESM 与各语言 NLS 文本 / 外部包构建输出。
2. **`package.json` 只把 `name` 改成 `@nide/monaco`**，其余保持上游原样（`private: true`、
   `scripts` / `devDependencies` 等）。保留上游 manifest 是为了源码构建命令能直接重跑。
   - `@nide/editor` 依赖写的是 **`"link:../../vendor/monaco"`**；`pnpm-workspace.yaml` **不含**
     `vendor/*`。这样 pnpm 只把 `vendor/monaco` 软链成依赖，不会把它当工作区包安装上游 47 个
     构建依赖或跑 `postinstall`。需要构建时在 `vendor/monaco` 里单独用 `npm`（由上面的根脚本做）。

### 怎么更新到新的上游 tag

```powershell
# 1. 从上游拉新 tag 的子树（package.json 大概率冲突：只保留 name 改成 @nide/monaco，其余用上游）
git subtree pull --prefix=vendor/monaco https://github.com/microsoft/monaco-editor.git vX.Y.Z --squash

# 2. 重新生成不进 git 的 esm/（版本戳与 package.json 不一致时会自动重建）
pnpm install
# 或只重建：pnpm ensure:monaco

# 3. 验证
pnpm typecheck
pnpm vitest run packages/editor
pnpm build
```

- 不要 `git add vendor/monaco/esm`：构建产物不提交；只提交上游 subtree 的变化与本地那行
  `package.json` 的 `name`（如冲突）。
- 构建在 `vendor/monaco` 里生成被忽略的 `node_modules/`、`out/` 与 `esm/`，可随时删；删掉后
  `pnpm ensure:monaco` 会重建。
- 上游根 `package.json` 的 npm 发布版本另带运行时 `dependencies`（`marked` / `dompurify` /
  `@vscode/diff`）。本应用目前只 import `editor/editor.api` + Markdown 语言注册，不依赖它们；
  以后要用到相关功能时按官方 npm 包的 `dependencies` 补。
- 谁依赖它：只有 `@nide/editor`（`link:` 依赖，ADR 0030 / ADR 0031）。其它包要用 Monaco 类型或
  API 时依赖 `@nide/monaco`，不直接装 npm 上的 `monaco-editor`。`vendor/monaco` 不参与
  eslint / prettier，也不被我们的 tsconfig include（走它自带 `esm/**.d.ts`）。
- 许可证：`vendor/monaco/LICENSE.txt`、`ThirdPartyNotices.txt`（上游仓库自带）。
