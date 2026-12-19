# packages/ui

**UI 的默认实现。** shadcn base 组件、布局与控件模板、主题与样式。
接口与机制在 [`@nide/ui-contracts`](../ui-contracts)（ADR 0025）——本包只负责"默认长什么样"。

## 组件来源（ADR 0023）

- 控件外观来自 **shadcn/ui 的 base 风格源码**（`src/components/ui/`）：白盒，代码属于仓库；
- 图标统一用 **Lucide**（`lucide-react`）；
- 样式用 **Tailwind v4**，颜色走 CSS 变量（`--background` 等；`--nide-*` 映射到它们）。

shadcn 组件**不是模板**：要进插槽的控件由 `src/kit/` 包一层 `defineTemplate`（如 `kit/Button`）。
`components/ui/*` 与 `lib/utils.ts` 的目录与上游一致，`shadcn add` 生成的代码可以直接落进来。

## 目录

| 目录 | 放什么 |
| --- | --- |
| `src/components/ui/` | shadcn base 组件源码（button / card / separator / scroll-area / sidebar / input / label / empty / dialog / popover / calendar / **menubar / dropdown-menu**）；Dialog 用 Base UI Dialog 原语，Popover 用 Base UI Popover 原语，Menu / Menubar 用 Base UI Menu / Menubar 原语，Calendar 用 react-day-picker；`cn-dialog*` / `cn-popover*` / `cn-calendar*` 取自 base-nova + `tw-animate-css` 的 data-open / data-closed 动画 |
| `src/kit/DatePicker.tsx` | 日期选择器模板（shadcn base date-picker 示例同款：描边 `Button` 触发器 + `PopoverContent` 里的 `Calendar`；值 `YYYY-MM-DD`、`min` / `max` 禁用越界日期、可清除；date-fns 按 locale 格式化） |
| `src/kit/` | 模板：终态（Button / Input / TitleBar 的按钮 / TitleBarMenuButton / TitleBarSettingsButton / TitleBarLeading / AppMenubar / Tree / TreeMenu / TabView）与组合（SidebarLayout / TitleBar / SidebarNav / ToolWindow）；**`TitleBar` 是可复用外框**：最左应用 icon + 左 / 中 / 右三段插槽 + 最右三个窗口控制按钮；Tree 的右键菜单与 AppMenubar 共用 `@nide/ui-contracts` 的 `MenuItem` 分组 / priority / 快捷键约定 |
| `src/lib/utils.ts` | `cn()`（clsx + tailwind-merge），与 shadcn 上游路径一致 |
| `src/styles/cn.css` | base 风格的 `cn-*` 类（从 style-vega.css 摘出用到的部分） |

## 和 contracts 的分工

```
@nide/ui-contracts   接口、模板机制、校验、注册表
        ↑
@nide/ui             默认实现（本包）：组件、布局模板、样式
```

- `defineTemplate` / `defineInterface` / `SIDEBAR_LAYOUT_INTERFACE` 等都从
  `@nide/ui-contracts` 导入；本包不导出它们。
- 第三方 UI 包替换默认实现时只依赖 contracts，不依赖本包。

## 边界

- 依赖：`@nide/ui-contracts`、`@nide/core`、`@nide/i18n`、shadcn/Base UI/Tailwind 相关包；日期控件另依赖 `react-day-picker`、`date-fns`。
- **不许** import `host`、`apps`、`sdk`（sdk 依赖它，反向会成环）。
- **不许**出现 `node:`、`electron`、`fs`、`path`。这是浏览器代码。
- 不放业务：不读项目文件、不解析章节。数据从 `window.hostAPI` 来。
- 不放"某扇窗专属"的状态。

## 什么时候该放这里

问两句：**第二个窗口会用到它吗？** 会 → 放这里。**它是可复用的展示单元吗？** 是 → 做成模板；
只在一个能力里用 → 放那个能力包的 `src/kit/`。
