# packages/sdk

**插件作者能看到的全部 API。** 插件只认这个包（加 `core` 与 `ui` 的公共部分）。

## 职责

| 导出 | 作用 |
| --- | --- |
| `useHost()` | 宿主 API 门面：`available()` / `invoke(namespace, method, ...args)`。**不是 React Hook**，任何地方都能调 |
| `bootInfo()` | 启动信息：窗口 id / 语言 / 当前项目路径；不在窗口里运行时为 `null` |
| `currentWindow()` | 当前窗口 id；没有启动信息时回落 `'main'`（宁可画主窗口，不要白屏） |
| `HostApi` / `BootInfo` / `HostBridge` | 上面几个东西的类型 |
| `TemplateComponent` / `Slots` / `SlotContent` | 转出 `ui` 的模板类型，插件只依赖 `sdk` 就能写界面 |

`invoke` 的路径是 `namespace`（服务名，如 `project`）+ `method`（如 `list`）+ 可变参数；
宿主用它做权限判断（插件调用会带 `caller.pluginId`），所以插件**不需要**、也**拿不到**
任何 IPC 通道名。

## 边界

- 允许依赖：`core`、`ui`。
- **不许** import `host`、`apps`。插件拿不到宿主实现，只能调 RPC。
- 不在这里实现能力。这里只有"怎么调宿主"的胶水；实现要么在 host，要么在 `ui`。

## 为什么单独成包

因为它是**契约面**：插件作者读的是这一份 API，而不是 `ui` 的全部内容。它单独成包之后，
"插件能用什么"变成可枚举的（看 `src/index.ts` 的导出），而不是一句"看源码吧"。

## 入口

```ts
import { useHost, bootInfo } from '@nide/sdk'

const host = useHost()
const list = await host.invoke('project', 'list')
```
