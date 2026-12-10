# AGENTS.md — packages/i18n-zh-cn

1. **这是唯一真相源**：新增文案先加这里，再给 `i18n-en-us` 补。
2. **只放数据**：`locale` + 扁平 `messages`，没有逻辑、没有依赖。
3. key 形如 `<namespace>.<area>.<name>`；占位符写 `{name}`。
4. 删 key 等同破坏性变更：先 grep 全仓引用。
