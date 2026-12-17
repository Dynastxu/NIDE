# packages/workbench

**工作台业务。** 只定义**七个区域**与默认布局；区域里放什么由其他能力包贡献（ADR 0027）。

## 七分区

区域只表示"位置"，不代表内容——同一个区域可以放项目树，也可以放 Git、搜索或任何别的视图：

```
┌────┬─────────────┬──────────────┬─────────────┬────┐
│    │   leftTop   │              │  rightTop   │    │
│按钮├─────────────┤    editor    ├─────────────┤按钮│
│条  │ leftBottom  │              │ rightBottom │条  │
│    ├─────────────┴──────────────┴─────────────┤    │
│    │   bottomLeft      │     bottomRight      │    │
├────┴───────────────────┴──────────────────────┘────┤
│ 状态栏                                              │
└─────────────────────────────────────────────────────┘
```

| 区域 | 说明 |
| --- | --- |
| `editor` | 中间主区，不可收起 |
| `leftTop` / `leftBottom` | 左列上下两块 |
| `rightTop` / `rightBottom` | 右列上下两块 |
| `bottomLeft` / `bottomRight` | 底栏左右两块（横跨两条按钮条之间） |

接口在 `@nide/ui-contracts` 的 `WORKBENCH_INTERFACE`：区域集合是契约，摆放是当前 UI 包/默认实现的自由。
第三方 UI 包实现同一个接口即可替换布局，但七个区域必须都在。

> 区域本身不绑定任何业务；现在只有左上的**文件树**是真实视图。之前用来验证多视图切换的
> 示例按钮（结构 / Git / 通知……）已停用：定义还在 `WorkbenchView.tsx` 的
> `DEBUG_SAMPLE_VIEWS` 里，运行时不注册、不渲染，需要调试时再启用。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| host 半：注册 `window-workbench`（1360×860） | ✅ |
| client 半：`WorkbenchLayout`（IDEA 式：两条通高按钮条 + 上排 + 横跨的底栏 + 状态栏，shadcn Resizable） | ✅ |
| 区域视图外壳 | ✅ 每个区域视图套 `ToolWindow`（标题栏 + 内容；中间主视图除外） |
| 区域内容 | ✅ 左上区是 `@nide/project` 的文件树；其余区域暂时没有启用的视图（无按钮、不渲染工具窗） |
| 占位视图 | ⏸ 收进 `DEBUG_SAMPLE_VIEWS`，只留代码不执行 |
| 每区多视图 | ✅ 按钮带 `viewId`，同区分组、点击切换/收起（当前每区只启用了已实现的那几个） |
| 中间主视图 | ✅ `@nide/ui` 的 `TabView` 标签页：打开的文件（`@nide/editor` 的 `EditorFileView`）和图鉴条目（`@nide/project` 的 `CompendiumEntryView`）各占一个标签（icon + 标题 + 默认 × 关闭）；双击 / 右键左侧打开或切过去；切标签不丢状态（ADR 0031 / 0032 / 0033） |
| 图鉴条目主视图 | ✅ 图鉴条目编辑不再用弹窗：`WorkbenchView` 把 `CompendiumEntryView` 放进标签内容；新建条目是草稿标签，保存后标题换成条目显示名；同一条目只开一个标签；保存后递增 `refreshToken` 让树重扫；`onDirtyChange` 与文件标签共用关闭 icon 圆点 / 未保存关闭确认；条目在树里删除时关闭对应标签 |
| 文件编辑 | ✅ `@nide/editor` 的 `EditorFileView`：挂载读文件、`Ctrl/Cmd+S` 保存；没有编辑器状态条 / 保存按钮 |
| 未保存状态 | ✅ 由 `EditorFileView` 的 `onDirtyChange` 上报；工作台把该标签的关闭 icon 从默认 × 换成实心圆点。关闭行为由工作台提供：已保存直接关，未保存弹窗确认（取消 / 不保存并关闭），关闭后选相邻标签 |
| 文件树右键 | ✅ "项目"面板：章节分组行 → 新建章节；章节行 → 重命名 / 删除；图鉴分组行 → 新建图鉴本；图鉴本行 → 新建条目 / 编辑字段；图鉴条目行 → 编辑 / 删除；空白处不弹菜单。图鉴本 / 条目由 `project` 的结构操作管理（ADR 0033） |
| 图鉴 | ✅ 图鉴本（`compendium.yaml` 自定义字段、类型预设、范围、必填 `id`）+ 条目（一个 YAML，按字段类型填值，`id` 全部图鉴间唯一）；树里图鉴本下显示条目，双击图鉴本打开字段弹窗，双击条目在主视图标签里编辑（日期字段用 `@nide/ui` 的 `DatePicker`） |
| 编辑器预加载 | ✅ 工作台空闲时（`requestIdleCallback`，最迟 2 秒）调 `@nide/editor/client` 的 `preloadMonaco()` 预加载 Monaco 运行时 chunk（不创建编辑器），让第一次打开文件不用等；打开文件时 `EditorFileView` 也会与 `editor.read` 并行预加载 |

## 边界

- 依赖：`core`（窗口形状）、`windows`（注册）、`ui-contracts`（模板）、`ui`（布局 + `TabView`）、`i18n`、
  `project`（client：文件树 `ProjectExplorer`）、`editor`（client：`EditorFileView`）。
- 窗口状态（展开的区、激活视图、打开的文件列表、选中的标签）在工作台；不读盘、不解析正文——
  文件读写走 `@nide/editor` 的 `editor.read` / `editor.write`（ADR 0031）。

## 入口

```ts
import workbenchPlugin, { WORKBENCH_WINDOW_ID } from '@nide/workbench'
import WorkbenchView from '@nide/workbench/client'
```

