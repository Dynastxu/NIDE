# packages/workbench

**工作台业务。** 只提供七视图的**定义**与默认布局；具体内容由其他能力包贡献（ADR 0027）。

## 七视图

| 区域 | 放什么（由谁贡献） |
| --- | --- |
| `explorer` | 项目文件树（explorer 能力） |
| `editor` | 正文编辑器（editor 能力） |
| `outline` | 大纲（outline 能力） |
| `clues` | 线索（clue 能力） |
| `git` | Git 状态与 diff（git 能力） |
| `search` | 全局搜索（search 能力） |
| `status` | 状态栏（壳 / 各能力） |

接口在 `@nide/ui-contracts` 的 `WORKBENCH_INTERFACE`：区域集合是契约，摆放是当前 UI 包/默认实现的自由。
第三方 UI 包实现同一个接口即可替换布局，但七个区域必须都在。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| host 半：注册 `window-workbench`（1360×860） | ✅ |
| client 半：`WorkbenchLayout`（IDEA 式：两条通高按钮条 + 左列/编辑器/右列 + 底栏，可拖拽分隔条） | ✅ |
| 七个区域的内容 | ⏸ 贡献点注册表落地后接上；现在显示占位 |

## 边界

- 依赖：`core`（窗口形状）、`windows-launcher`（注册）、`ui-contracts`（接口/模板）、`ui`（默认组件）。
- 不依赖任何业务能力包（git / editor / project）——它们反过来往这里贡献内容。
- 不读磁盘、不解析章节；内容全部来自贡献。

## 入口

```ts
import workbenchPlugin, { WORKBENCH_WINDOW_ID } from '@nide/workbench'
import WorkbenchView from '@nide/workbench/client'
```


