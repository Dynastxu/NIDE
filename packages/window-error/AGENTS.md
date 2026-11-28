# AGENTS.md — packages/window-error

1. **inject 只依赖 `windows`**。加 `project` 或别的东西会让"项目坏了"变成"错误窗口也起不来"，
   兜底就没了。
2. **id 用 `core` 的 `ERROR_WINDOW_ID`**，不写字面量 `'window-error'`。
3. **尺寸够看就行**：720×480、最小 520×360。错误窗口不是第二个主窗口。
4. **它也是普通窗口包**：走 `ctx.windows.register`，没有"特例注册"路径。
5. client 半只显示"缺了什么、怎么办"（重试 / 打开日志目录），不加载编辑器、不读项目。
6. host 半不写业务：不读文件、不解析配置——那是 `project` 的事，它失败时本窗口才出现。
