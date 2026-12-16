# ADR 0032 — 主视图标签页模板 `TabView` 放在 `@nide/ui`

- 状态：已采纳
- 日期：2026-12-16
- 关联：ADR 0031（editor 的文件读写与标签页）、ADR 0006（模板 / 插槽）、ADR 0025（ui-contracts 与 ui）

## 背景

主视图（工作台中间的 editor 区）打开文件必须以**标签页**呈现。用户给出的标签页参数：

- 标签 icon；
- 标签标题；
- 关闭 icon（有默认值）；
- 实际视图内容；
- 标签右侧自定义视图（可选）——选中该标签时显示在标签栏右侧，由选中视图提供。

旧实现把标签页直接写在 `client-ui-editor` 里，别的窗口/视图想用同一套标签外观只能重写。
标签栏本身不含业务：它只负责"一排带图标和关闭按钮的标签 + 当前内容 + 右侧自定义位"。

## 结论

- 在 `@nide/ui` 增加 **`TabView` 终态模板**（`src/kit/TabView.tsx`），导出 `TabItem`、
  `TabViewProps`、`TabView`：

  | `TabItem` 字段 | 含义 | 必填 |
  | --- | --- | --- |
  | `id` | 稳定 id（选中 / 关闭用） | 是 |
  | `title` | 标签标题 | 是 |
  | `icon` | 标签 icon（ReactNode） | 否 |
  | `closeIcon` | 关闭 icon（ReactNode）；不传用内建 Lucide `X` | 否（有关闭回调时渲染关闭按钮） |
  | `content` | 实际视图内容，`SlotContent`（只收模板） | 是 |
  | `right` | 选中该标签时标签栏右侧的自定义视图，`SlotContent`（可选） | 否 |

  `TabViewProps` 还接受 `activeId`、`onSelect(id)`、`onClose(id)`、`empty`（没有标签时显示的模板）。
  不传 `onClose` 则不渲染关闭按钮。
- 右侧自定义视图只显示**当前选中标签**的 `right`；换标签就换右侧视图。
- 内容区渲染所有标签的 `content`，非选中的用 `hidden` 隐藏——切换标签不卸载编辑器实例，
  不丢未保存内容与光标。
- 组件只做外壳与交互；打开 / 保存 / 脏标记由调用方（工作台与 `@nide/editor`）负责。
  标签栏 / 关闭按钮的文案走词条（`ui.tab.tabs` / `ui.tab.close`）。
- 模板的 `content` / `right` / `empty` 走 `assertSlotContent` 校验，非模板元素在开发期抛错。

## 现在谁在用

- `WorkbenchView`：每个打开的文件一个 `TabItem`，`icon = FileText`，标题 = 章节/线索名，
  `content = <EditorFileView …/>`，关闭回调关闭对应文件。`right` 目前没有真实提供者
  （参数已支持，测试覆盖）；以后编辑器可把"保存状态 / 分栏"等作为选中视图的右侧自定义视图。

## 何时重看

- 需要拖拽重排 / 分栏 / 多组标签时：扩展 `TabView` 或引入更强的模板，仍不把业务塞进 `ui`。
- 若第三方 UI 包要换自己的标签页实现：接口要进 `ui-contracts`（目前仅默认实现包内有模板）。
