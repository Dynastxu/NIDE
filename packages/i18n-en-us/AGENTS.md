# AGENTS.md — packages/i18n-en-us

1. **只放数据**：`locale` + 扁平 `messages`，没有逻辑、没有依赖。
2. 缺 key 时回落 `zh-CN`，再回落 key 本身；不要求一次补全，但新增文案要跟上。
3. key 与 `i18n-zh-cn` 完全一致；改名先改真相源。
