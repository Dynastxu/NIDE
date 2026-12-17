# packages/ui-contracts

**UI 的契约层。** 只定义"能有什么、怎么拼、怎么校验"，**不含任何默认实现**（ADR 0025）。

## 现在有什么

| 模块 | 内容 |
| --- | --- |
| `src/templates/` | `defineTemplate`、`defineInterface`、`CONTENT`、`SlotContent`/`Slots`、运行期校验 |
| `src/templates/contracts.ts` | 内置布局接口：`SIDEBAR_LAYOUT_INTERFACE`、`TITLE_BAR_INTERFACE` |
| `src/slots/` | 插槽元数据与校验的入口 |
| `src/renderer/` | `<Slot>` / `<SlotProvider>`（把插槽接到 React 上） |
| `src/window-views/` | 窗口视图注册表（窗口 id → 界面组件） |
| `src/registries/title-bar-actions.ts` | 标题栏动作注册表 |
| `src/registries/title-bar-views.ts` | 标题栏视图贡献注册表（left / center / right，priority 越大越靠左） |
| `src/menus/` | 顶栏与右键菜单共用的贡献模型、分组 / priority 排序、`menus` 注册表与 `useMenu` / `useTopLevelMenus` |
| `src/shortcuts/` | 快捷键注册表（冲突检测、`Mod` 按平台展开、输入控件保护）与 `shortcutRegistry` |

## 和 `@nide/ui` 的关系

```
@nide/ui-contracts   接口 + 机制 + 校验        （本包，第三方 UI 包也依赖它）
        ↑
@nide/ui             默认实现：shadcn 组件、TitleBar、SidebarLayout、主题与样式
        ↑
window-* / apps      使用默认实现，或换成第三方 UI 包
```

第三方 UI 包要替换某个默认模板时，只需 `implements` 对应的接口（比如
`SIDEBAR_LAYOUT_INTERFACE`），插槽集合由接口给出。

## 边界

- 依赖：只有 `react`。
- 不 import 任何能力包，不碰 `node:` / `electron` / DOM API。
- 不放颜色、间距、组件——那些是 `@nide/ui` 的事。

## 入口

```ts
import { defineTemplate, defineInterface, CONTENT } from '@nide/ui-contracts'
import { SIDEBAR_LAYOUT_INTERFACE } from '@nide/ui-contracts/templates/contracts'
```
