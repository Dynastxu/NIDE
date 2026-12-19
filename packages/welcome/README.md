# packages/welcome

**欢迎窗口。** 没有项目时启动落到这里（`windows-launcher` 的规则），列最近打开的项目。

## 现在有什么

| 部分 | 状态 |
| --- | --- |
| host 半：注册描述符（880×560，最小 720×480） | ✅ |
| client 半：欢迎页（标题 + 最近项目列表） | ✅ |
| 右上角新建项目按钮 | ✅ 打开目录选择框新建项目 |
| 空状态的新建 / 打开按钮 | ✅ 依赖文件对话框能力 |
| 打开或新建项目成功后 | 打开工作台窗口并关闭欢迎窗口，不再显示“已打开项目”提示 |

## 数据从哪来

| 动作 | 调用 |
| --- | --- |
| 列最近项目 | `useHost().invoke('project', 'list')` |
| 打开项目 | `useHost().invoke('project', 'open', path)` |

界面不直接拼路径、不读磁盘——那些都在 `project` 能力里。

## 界面分工

- `WelcomeView`：取数据（`project.list` / `project.open`）、错误提示、busy 状态；
- `WelcomeContent`：纯展示，单测直接渲染它。

这样"取数据"和"长什么样"可以分开验证。

## 边界

- 依赖：`core`（窗口形状）、`windows-launcher`（`ctx.windows`）、`sdk`（调宿主）、
  `ui`（`defineTemplate`）、`cordis`。
- 不依赖 `project` 的实现：只用 RPC 的 `project.*`，类型用本包自己的 `WelcomeProject`。
- 样式只作用于 `.nide-welcome*`，颜色用 `--nide-*` 变量。

## 入口

```ts
import { WELCOME_WINDOW_DESCRIPTOR } from '@nide/welcome'
import windowWelcomePlugin from '@nide/welcome/host'
import WelcomeView from '@nide/welcome/client'
```
