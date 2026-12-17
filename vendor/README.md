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

1. **`vendor/monaco/esm/` 是从这棵源码树构建出来的**（上游 git 树不提交构建产物）。
   用上游自己的构建脚本：
   - `npm ci --ignore-scripts`（上游 47 个构建 devDependencies）；
   - `npm run build-lsp`（monaco-lsp-client）；
   - `npm run build-monaco-editor`（rollup 构建 ESM + AMD/min/dev，产物在 `out/monaco-editor/`）；
   - 把 `out/monaco-editor/esm/` 拷到 `vendor/monaco/esm/` 并提交（`git add -f`，原因见下）。
   **提交的只有 `esm/`**；`min/`、`dev/` 与整个 `out/` 不提交（应用只用 ESM + Vite）。
   `esm/` 里同时有 Monaco 各语言 NLS 文本与外部包（`@vscode/l10n`、`monaco-lsp-client`）的构建输出，
   这正是编辑器运行时需要的。
2. **`package.json` 只把 `name` 改成 `@nide/monaco`**，其余保持上游原样（`private: true` 等）。
   上游的 `scripts` / `devDependencies` 留着，源码构建命令可直接重跑。
   - `@nide/editor` 依赖写的是 **`"link:../../vendor/monaco"`**；`pnpm-workspace.yaml` **不含**
     `vendor/*`。这样 pnpm 只把 `vendor/monaco` 软链成依赖，不会把它当工作区包安装上游 47 个
     构建依赖或跑 `postinstall`。需要构建时在 `vendor/monaco` 里单独用 `npm`。

### 怎么更新到新的上游 tag

```powershell
# 1. 从上游拉新 tag 的子树（package.json 大概率冲突：只保留 name 改成 @nide/monaco，其余用上游）
git subtree pull --prefix=vendor/monaco https://github.com/microsoft/monaco-editor.git vX.Y.Z --squash

# 2. 在这棵源码树里重新构建 esm/
cd vendor\monaco
npm ci --ignore-scripts
npm run build-lsp
npm run build-monaco-editor
Remove-Item esm -Recurse -Force
Copy-Item out\monaco-editor\esm esm -Recurse
cd ..\..

# 3. 提交构建产物（上游 .gitignore 有 **/out/，esm/external 下几个 out 目录会被忽略，必须 -f）
git add -f vendor/monaco/esm

# 4. 验证
pnpm install
pnpm typecheck
pnpm vitest run packages/editor
pnpm build
```

- 为什么用 `git add -f`：上游 `.gitignore` 的 `**/out/` 会把 `esm/external/monaco-lsp-client/out`、
  `esm/external/@vscode/l10n/...` 等构建输出也忽略掉；不强制 add，提交的 `esm/` 会不完整。
- 构建在 `vendor/monaco` 里会生成被忽略的 `node_modules/` 与 `out/`；不提交，可随时删。
- 上游根 `package.json` 的 npm 发布版本另带运行时 `dependencies`（`marked` / `dompurify` /
  `@vscode/diff`）。本应用目前只 import `editor/editor.api` + Markdown 语言注册，不依赖它们；
  以后要用到相关功能时按官方 npm 包的 `dependencies` 补。
- 谁依赖它：只有 `@nide/editor`（`link:` 依赖，ADR 0030 / ADR 0031）。其它包要用 Monaco 类型或
  API 时依赖 `@nide/monaco`，不直接装 npm 上的 `monaco-editor`。`vendor/monaco` 不参与
  eslint / prettier，也不被我们的 tsconfig include（走它自带 `esm/**.d.ts`）。
- 许可证：`vendor/monaco/LICENSE.txt`、`ThirdPartyNotices.txt`（上游仓库自带）。
