# packages/window-settings

**设置窗口。** 从欢迎页（无项目）或项目窗口（带项目路径）打开；路径通过建窗参数传入。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| host 半：注册描述符（760×560，最小 640×480） | ✅ |
| client 半：设置页（当前项目 / 其它占位） | ✅ |
| 项目路径传递 | ✅ `--nide-project=` → `__NIDE_BOOT__.projectPath` |
| 真正的设置项 | ⏸ M1（外观 / 编辑器 / AI 供应商） |

## 项目路径怎么传

```ts
// 打开设置窗口的一方（比如欢迎页的标题栏按钮）
windowControls().openWindow({ id: 'window-settings', projectPath: null })
// 或从项目窗口：{ id: 'window-settings', projectPath: project.path }
```

main 收到请求后问 host 要描述符，建窗时把路径 URL 编码塞进 `additionalArguments`；
preload 同步读出来放进 `__NIDE_BOOT__.projectPath`。**没有项目时干脆不带这个参数**，
而不是传空串。

## 边界

- 依赖：`core`（窗口形状）、`windows-launcher`（`ctx.windows`）、`sdk`（读启动信息）、
  `ui`（`defineTemplate`）、`cordis`。
- 不依赖 `project`：设置窗口可能在没有项目时打开。
- 只显示路径，不读项目配置——配置读取归 `project` 能力。

## 入口

```ts
import { SETTINGS_WINDOW_DESCRIPTOR } from '@nide/window-settings'
import windowSettingsPlugin from '@nide/window-settings/host'
import SettingsView from '@nide/window-settings/client'
```
