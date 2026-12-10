# AGENTS.md — packages/windows

1. **错误窗口与启动器同生共死**：错误窗口的注册只能在 `windowsPlugin.apply` 里做，
   不许拆回独立包（ADR 0028）。
2. **`ctx.windows` 的类型只在本包声明**：其他包只 `inject: ['windows']`。
3. **不建窗**：`plan()` 只产出描符与回退，`new BrowserWindow` 是主进程的事。
4. **不读业务**：启动规则只看"有没有项目"；读项目结构是 `project` 的事。
5. **窗口 id 用 `window-*`**：`window-workbench` / `window-welcome` / `window-error`。
6. 错误窗口的界面只做兜底：不加载编辑器、不读项目、不调业务 RPC。
