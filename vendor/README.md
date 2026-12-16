# vendor

`vendor/` 放 **vendored 的第三方包**：它们是工作区包（`pnpm-workspace.yaml` 的 `vendor/*`），
可以像 `@nide/*` 包一样被依赖，但代码来自上游发行物而不是我们写的。

| 目录 | 包名 | 上游 | 版本 |
| --- | --- | --- | --- |
| `monaco/` | `@nide/monaco` | [monaco-editor](https://github.com/microsoft/monaco-editor) | 0.57.0 |

## `@nide/monaco`

- 内容：上游 npm 包 `monaco-editor@0.57.0` 的 `esm/` 目录 + `LICENSE` +
  `ThirdPartyNotices.txt` + `README.md`；`package.json` 改为包名 `@nide/monaco`、
  `type: module`，只保留 ESM 出口与运行时依赖（`marked` / `dompurify`）。
- 没带进来：`dev/`（source maps、示例）与 `min/`（AMD 构建）——应用只用 ESM + Vite。
- 改动方式：整目录替换 `esm/` 并同步 `package.json` 的版本 / commit 字段；不手改 `esm/` 源码。
- 谁依赖它：`@nide/editor`（ADR 0030 / ADR 0031）。其它包要 Monaco 类型或 API 时依赖
  `@nide/monaco`，不直接装 npm 上的 `monaco-editor`。

许可证与第三方声明见 `monaco/LICENSE`、`monaco/ThirdPartyNotices.txt`。
