# ADR 0028 — 合并 `windows-launcher` 与 `window-error` 为 `windows`

- 状态：已采纳
- 日期：2026-12-10
- 关联：ADR 0018（窗口注册与回退）、ADR 0027（按业务重组）

## 背景

`windows-launcher` 提供 `ctx.windows`（注册表 + 启动规则），`window-error` 只做一件事：
把错误窗口的描述符注册进同一个注册表，并提供它的 client 半。

两者共享一个 `ctx.windows`、同生共死：启动器缺了错误窗口就只剩 `fatal`；错误窗口
没有启动器也无处注册。拆成两个包唯一的好处是"可以只装其中一个"——但那个状态本身就是坏的。

## 结论

合并为 **`@nide/windows`**（目录 `packages/windows`）：

| 内容 | 之前 |
| --- | --- |
| `WindowsService` / `startupWindowId` / `PROJECT_WINDOW_ID` | `windows-launcher` |
| `windows/startup` 瀑布事件 | `windows-launcher` |
| RPC：`startup` / `plan` / `list` / `has` | `windows-launcher` |
| `ERROR_WINDOW_DESCRIPTOR` 注册 | `window-error` |
| 错误窗口 client 半（`ErrorView`） | `window-error` |

- 包名 `@nide/windows`；入口 `@nide/windows`（host 侧）与 `@nide/windows/client`（界面）。
- `nide.client.windowTypes` 仍声明 `window-error`，花名册照旧。
- 窗口 id 不变：`window-workbench` / `window-welcome` / `window-error`。

## 后果

- 包数 −1（17 个已建包；计划总数 33）。
- `apps/desktop`：`HOST_ROWS` 里 `windows-launcher` 与 `window-error` 两行合并成 `windows` 一行。
- `main` 的 `ERROR_WINDOW_DESCRIPTOR` 从 `@nide/windows` 导入。
- 启动器与兜底不再可能"只装一个"：这是想要的约束，不是副作用。

## 何时重看

- 需要"错误窗口可换成第三方实现"时：`window-error` 的 client 半已经走接口/花名册，
  可以只替换视图，不必拆包。
- 需要把启动规则做成可配置策略时，再评估是否把规则拆成独立插件。
