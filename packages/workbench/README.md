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

## 边界

- 依赖：`core`（窗口形状）、`windows`（注册）、`ui-contracts`（接口/模板）、`ui`（默认组件）、`i18n`。
- 不依赖任何业务能力包（git / editor / project）——它们反过来往这里贡献内容。
- 不读磁盘、不解析章节；内容全部来自贡献。

## 入口

```ts
import workbenchPlugin, { WORKBENCH_WINDOW_ID } from '@nide/workbench'
import WorkbenchView from '@nide/workbench/client'
```

