# packages/windows

**窗口系统。** 一个包管两件紧邻的事（ADR 0028）：

| 部分 | 内容 |
| --- | --- |
| 注册表 | `ctx.windows`：`register` / `list` / `plan` / `startup` |
| 启动规则 | 有项目 → `window-workbench`，否则 → `window-welcome`；`windows/startup` 瀑布可改写 |
| 错误窗口 | `ERROR_WINDOW_DESCRIPTOR` 注册（兜底目标）+ client 半错误界面 |

## 为什么合并

启动器与错误窗口必须同生共死：启动器缺了错误窗口就只剩 `fatal`。拆成两个包会出现
"装了启动器、忘了装兜底"的装配错误，而它们本来只共享一个 `ctx.windows`。

## 错误窗口的 client 半

`src/client/ErrorView.tsx`：只回答"哪里出错了 / 我能做什么 / 怎么报上去"。
默认导出是窗口界面组件，`gen:client-roster` 按 `nide.client.windowTypes`（`window-error`）
把它填进花名册。

## 边界

- 依赖：`core`（窗口形状）、`host`（RPC）、`project`（启动规则）、`ui` + `ui-contracts`（界面）、
  `i18n`（文案）。
- 不读项目结构、不建窗：`plan()` 只产出"开哪扇、多大"，真正 `new BrowserWindow` 的是主进程。
- 不依赖其他业务能力包。

## 入口

```ts
import windowsPlugin, { ERROR_WINDOW_DESCRIPTOR, PROJECT_WINDOW_ID } from '@nide/windows'
import ErrorView from '@nide/windows/client'
```
