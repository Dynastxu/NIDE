# packages/windows-launcher

**窗口注册表 + 启动规则**（ADR 0018）。`ctx.windows`。

## 负责什么

| 做 | 不做 |
| --- | --- |
| 注册表：`register(descriptor)` / `list()` | **不建窗**——`new BrowserWindow` 是主进程的事 |
| `plan(id)`：已注册 → `direct`；否则有错误窗口 → `fallback`；否则 `fatal` | 不实现窗口界面（那是 `window-*` 包） |
| 启动规则：有当前项目 → `window-workbench`；否则 → `window-welcome` | 不读配置、不读项目结构 |

## 为什么注册表和启动规则在一个包

它们紧邻：先由窗口包注册描述符，启动时按规则算 id 再打开；缺窗口时的回退也在同一个地方，
不用跨包传状态（ADR 0018 修订时砍掉了独立的 `windows` 包）。

## 与主进程的约定

主进程**不写死窗口**，它只调 RPC：

| RPC | 作用 |
| --- | --- |
| `windows.startup` | 启动时开哪扇、多大 |
| `windows.plan(id)` | 打开指定窗口（用户点"设置"这类） |
| `windows.list` | 已注册的窗口（排障） |

三类结果由 `core` 的 `WindowOpenPlan` 定义：`direct` / `fallback` / `fatal`。
`fatal` 意味着连 `window-error` 都没注册——那是启动链路自己的 bug。

## 启动窗口可被插件改写：`windows/startup`

`windows.startup` 先算默认计划，再交给瀑布事件：

```ts
ctx.on('windows/startup', async (plan, next) => {
  if (someCondition) return next({ kind: 'direct', window: welcomeDescriptor })
  return next(plan)          // 放行
  // 不调用 next() 就是否决：本次启动不建窗
})
```

- **默认计划已经包含"缺窗口回退"**：监听器拿到的是最终要执行的计划（`direct` / `fallback`）。
- 监听器可以改窗口、改尺寸，或直接返回一个新计划覆盖。
- 没有监听器时，瀑布直接返回默认计划。
- 这是启动路径上唯一的扩展点；`plan(id)`（用户点开某扇窗）暂不开放改写。

## 边界

- 依赖：`core`（`WindowDescriptor` / `WindowOpenPlan` / `ERROR_WINDOW_ID`）、`host`（RPC）、
  `project`（启动规则看当前项目）、`cordis`。
- 窗口 id 用 `window-*` 前缀（与包名一致），错误窗口是 `window-error`。

## 入口

```ts
import { WindowsService, startupWindowId } from '@nide/windows-launcher'
import windowsLauncherPlugin from '@nide/windows-launcher/host'
```

