# AGENTS.md — packages/windows-launcher

1. **不建窗**：这里只产出 `WindowOpenPlan`；`new BrowserWindow` 只在 `apps/desktop`。
2. **失败是值**：`plan()` 返回 `direct` / `fallback` / `fatal`，不抛异常。缺窗口是可预期
   状态（用户删了窗口包），只有 `fatal` 才算启动链路 bug。
3. **注册表 + 规则同包**：拆成两个包会让"先注册、后启动"的顺序跨包漂移；ADR 0018 已定。
4. **窗口 id 用 `window-*`**：`window-workbench` / `window-welcome` / `window-error`。
   不要用 `main` 这类短名，包名与 id 对不上时排障很痛苦。
5. **启动规则只产出 id**，存在性由 `plan()` 统一处理——规则里不要写 `if (has(id))`，
   那会让"缺窗口回退"出现两条路径。
6. **`windows/startup` 是启动路径唯一的扩展点**：默认计划已经含回退，监听器只负责
   改写或否决。不要在监听器里再查一遍注册表——那等于把回退逻辑写两遍。
7. 依赖 `project` 只为了读 `current()`；不要在启动规则里读配置或扫章节。
8. 改 `ctx.windows` 接口 = 改所有窗口包与主进程，属于破坏性变更：先写 ADR。

