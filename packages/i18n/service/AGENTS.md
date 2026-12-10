# AGENTS.md — packages/i18n

1. **只放机制，不放词条**：词条在 locale 变体包（`i18n-zh-cn` / `i18n-en-us`）。
2. **缺 key 返回 key 本身**并 warn 一次；不抛错、不白屏。
3. **回落链固定**：当前 locale → 语言主标签 → 默认 locale（zh-CN）→ key。
4. **词条 key 是公开契约**：形如 `<namespace>.<area>.<name>`，改名是破坏性变更。
5. 依赖只有 `react`；不 import `@nide/ui`、不碰 `node:` / `electron`。
6. **UI 里不写中文字面量**（AGENTS 根规则）：新文案先加 `i18n-zh-cn`，再补其它 locale。
