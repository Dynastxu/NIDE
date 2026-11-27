# ADR 0018 — 窗口是注册的：注册表 + 启动器 + 错误窗口兜底

- 状态：已采纳（细化 [0017](0017-window-form.md) 的窗口形态）
- 日期：2026-11-27

## 背景

0017 定了"三扇独立窗口"，但窗口种类是一个**封闭的联合类型**（`'main' | 'welcome' |
'settings'`），启动流程里写死了"有项目就开主窗口，否则开欢迎窗口"。这有两个问题：

1. 加一扇窗要改三处（类型、启动分支、`WINDOW_SPECS`），漏一处就是静默回落；
2. **窗口不存在时没有明确的失败路径**：只能白屏或什么都不发生。

目标：窗口像能力一样**注册**；启动时由一条规则函数决定开哪个；缺窗口要能看见、能报错。

## 结论

### 1. 窗口由包注册，启动器只做决定

| 包 | 侧 | 职责 |
| --- | --- | --- |
| `windows` | host | **注册表**：`ctx.windows.register(descriptor)` / `open(id)` / `list()`；描述符含 id 与尺寸 |
| `windows-launcher` | host | **启动规则**：`inject: ['windows', 'project']`，按规则算出启动窗口 id，交给注册表打开 |
| `window-main` / `window-welcome` / `window-settings` / `window-error` | host + client | host 半注册描述符；client 半是窗口本身 |
| 主进程 | bootstrap | **只执行描述符**：问 host 要"开哪个 + 多大"，然后建 `BrowserWindow`。不再有 `WINDOW_SPECS` |

启动规则（`windows-launcher`）：

```
有打开过的项目 → 'main'
没有           → 'welcome'
```

规则**只产出 id**，不检查它是否存在 —— 存在性由"打开时"统一处理（见下）。

### 2. 只在打开时发现缺失：回退到错误窗口

没有"必存在窗口"清单（早期版本有过 `required`，已删除：它是第二份真相，
和注册表迟早对不上）。规则只有一条：

```
open(id):
  1. 注册表里有 id       → 开它
  2. 没有 id，但有错误窗口 → 开错误窗口，显示"<id> 未注册"
  3. 连错误窗口都没有     → fatal：视为启动器崩溃，启动失败并记录原因
```

- 启动时（launcher）与运行时（用户点"设置"）走**同一条** `open` 路径，不写两套判断。
- `window-error` 也走注册表 —— 它不是一个特例，只是"兜底目标"这个 id 被 `core` 记住了
  （`ERROR_WINDOW_ID`）。
- 第 3 种情况是**启动链路的 bug**（错误窗口是内置包），所以用 `fatal` 而不是再找一个兜底。

### 3. 类型：窗口 id 是字符串，不是封闭联合

`core` 里保留 `WindowId = string`、`ERROR_WINDOW_ID`、`WindowDescriptor` 与
`WindowOpenPlan`（`direct` / `fallback` / `fatal` 三种结果）；已知 id 的**自动补全**由
生成物（`windows.generated.ts`）提供，而不是手写联合类型。这样"加一扇窗"不需要改 `core`。

## 选项（为什么不是别的）

1. **保持封闭联合 + 写死启动分支**：最少改动；但加窗口要改三处，且没有失败路径。
2. **运行时注册表（host 的 `ctx.windows`）+ 启动器**：加窗口 = 加包 + 注册描述符；
   失败路径明确；主进程只执行描述符。**选它。**
3. **主进程自己维护注册表**：主进程没有 Cordis 树，等于把注册逻辑塞回 bootstrap，
   又会离"一切皆插件"越来越远。

## 后果

- 包数 +3：`windows`、`windows-launcher`、`window-error`。
- 主进程变薄：`WINDOW_SPECS` 消失，只剩"问 host → 建窗 → 交 port"。
- 加一扇窗 = 加一个包（host 半注册 + client 半实现）+ 跑一次花名册生成器；不改主进程、
  不改 `core`。
- 启动失败只有**一种**形态：连错误窗口都没有（`fatal`，启动器崩溃）。
  "打开一个没注册的窗口"是可恢复的，落到错误窗口并显示缺的是哪个。

## 何时重看

- 需要"第三方插件在运行时新增一扇窗" → 注册表已经支持，只需给 `sdk` 加一个
  `registerWindow`，并确认客户端 bundle 能加载那扇窗的 UI。
- 错误窗口本身需要更丰富的能力（重试、打开日志目录）→ 它是普通窗口包，按需长大。
