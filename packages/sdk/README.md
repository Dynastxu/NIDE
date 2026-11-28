# packages/sdk

**客户端桥。** 渲染进程调宿主方法的唯一入口 —— **内置窗口和第三方插件都用它，没有第二套。**

## 它不是"插件 API"

第三方插件就是一个 cordis 插件，跟我们写的内置能力没有任何写法差异：

| | 内置能力 | 第三方插件 |
| --- | --- | --- |
| 是什么 | cordis 插件 | cordis 插件 |
| host 半 | 跑在 host 树里，`inject` / `provide` | 跑在**插件子进程**里，同样的 cordis 手段，拿到的 ctx 受限 |
| client 半 | 跑在客户端树里 | 跑在客户端树里（bundle 由宿主注入） |
| 调宿主 | `useHost()` | `useHost()` |
| 差别 | 装在哪 | 装在哪 + 权限按 `nide.plugin.permissions` 判 |

所以这里**没有**插件专用的协议或写法；只有"客户端怎么跟宿主说话"这一件事。

## 导出

| 导出 | 作用 |
| --- | --- |
| `useHost()` | 宿主门面：`available()` / `invoke(namespace, method, ...args)`。**不是 React Hook**，任何地方都能调 |
| `bootInfo()` | 启动信息：窗口 id / 语言 / 当前项目路径；不在窗口里运行时为 `null` |
| `currentWindow()` | 当前窗口 id；没有启动信息时回落 `'main'` |
| `HostApi` / `BootInfo` / `HostBridge` | 上面几个东西的类型 |
| `TemplateComponent` / `Slots` / `SlotContent` | 转出 `ui` 的模板类型，写界面时不用再依赖 `ui` |

`invoke` 的路径是 `namespace`（服务名，如 `project`）+ `method`（如 `list`）+ 可变参数；
宿主用它做权限判断（插件调用会带 `caller.pluginId`），所以 client 代码**不需要**、也**拿不到**
任何 IPC 通道名。

## 边界

- 允许依赖：`core`、`ui`。
- **不许** import `host`、`apps`：client 侧只能调 RPC，拿不到宿主实现。
- 不在这里实现能力。这里只有"怎么调宿主"的胶水。

## 入口

```ts
import { useHost, bootInfo } from '@nide/sdk'

const host = useHost()
const list = await host.invoke('project', 'list')
```
