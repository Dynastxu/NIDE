# packages/window-error

**错误窗口。** 启动链路的最后一道兜底（ADR 0018）：目标窗口没注册、启动失败、配置读坏，
都落到这里显示原因。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| host 半：注册描述符（id 用 `core` 的 `ERROR_WINDOW_ID`） | ✅ |
| client 半：`ErrorView`（显示缺了哪个窗口 / 原因 / 下一步） | ✅ 可用 `pnpm dev:preview` 预览 |

## 为什么它必须存在

`windows-launcher` 的 `plan()`：

```
目标窗口已注册      → direct
目标缺失，有错误窗口 → fallback（显示 missing）
连错误窗口都没有    → fatal：启动失败
```

所以 `window-error` 是唯一"不能省的窗口包"。它自己也走注册表，不是特例。

## 尺寸

`720 × 480`（最小 `520 × 360`）：够放下错误信息与一行提示，不与主窗口抢地方。

## 边界

- 依赖：`core`（`ERROR_WINDOW_ID` / `WindowDescriptor`）、`windows-launcher`（`ctx.windows`）、
  `cordis`。
- `inject` 只依赖 `windows`——错误窗口不该依赖 `project`，否则项目配置读坏时它自己也起不来。

## 入口

```ts
import { ERROR_WINDOW_DESCRIPTOR } from '@nide/window-error'
import windowErrorPlugin from '@nide/window-error/host'
```

