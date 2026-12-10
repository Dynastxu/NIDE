# packages/i18n

**词条机制。** 按 locale 注册、按回落链解析、给 React 提供 `t()`；不含任何词条数据。

## 现在有什么

| 导出 | 作用 |
| --- | --- |
| `createI18n({ locale, fallback })` | 创建词条工具：`register(locale, messages)` / `setLocale` / `t(key, vars)` / `subscribe` |
| `I18nProvider` | React Provider，壳在启动时包一层 |
| `useT()` | 取 `t()`，locale 变化时重新渲染 |
| `useI18n()` | 取整个工具（需要 `setLocale` 时用） |

## 回落链

```
当前 locale → 语言主标签（zh-CN → zh）→ 默认 locale（zh-CN）→ key 本身
```

缺 key 时返回 **key 本身**并 warn 一次——界面上看到 `welcome.projects.title` 比看到空白容易排查。

## 词条从哪来

来自 locale 变体包（`@nide/i18n-zh-cn` 是唯一真相源，`@nide/i18n-en-us` 是英文），
由渲染进程启动时注册。第三方 UI 包可以注册自己的 namespace，或补默认 UI 包缺的 key。

## M0 的简化

DESIGN §12.1 把 `i18n` 规划成 host 能力（`ctx.i18n`）。M0 先在**渲染进程**做机制：
词条随 client bundle 静态注册，不需要跨进程传。等需要"宿主侧也生成文案"（日志、错误页）
时再把注册表搬到 host，并通过 boot 快照下发。

## 边界

- 依赖只有 `react`；不 import 任何能力包。
- 词条数据不在本包（放变体包）。
- 文案 key 形如 `<namespace>.<area>.<name>`；namespace 由 `package.json` 的
  `nide.i18n.namespace` 声明。
