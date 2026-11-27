# packages/core

**跨进程形状 + 领域纯规则。三个进程唯一都能 import 的地方。**

## 职责

| 目录 | 放什么 |
| --- | --- |
| `src/contracts/` | 进程之间传的形状：IPC 频道名、RPC 帧、参数/返回值类型、词条基础表 |
| `src/domain/` | 两个进程都要**算**的纯规则：路径→项目名、章节编号、frontmatter、配置解析、文件树 |

## 边界

- **零依赖**：不 import 任何 `@nide/*` 包，连 `import type` 也不行。
- **零平台**：不碰 `node:`、`electron`、DOM、`window`、`fs`。
- 只放"数据形状"和"纯函数"。任何需要 IO、需要 Cordis、需要 React 的东西都不在这里。

## 入口

```ts
import { WINDOW_ARG_PREFIX } from '@nide/core/contracts/window'
import { projectNameFromPath } from '@nide/core/domain/project'
```

## 为什么它必须存在

同一个字符串（`--nide-window=`、频道名、错误码）只要两端各写一次，改的时候就会漏一边，
症状是"不报错但行为不对"。同一个纯规则（`D:\Novel\My Story` → `My Story`）只要两处各写
一遍，就会在 Windows 路径、末尾斜杠、根目录这三个边界上产生分歧。

`npm run lint:imports` 会检查本包的自包含性：本包出现任何跨包 import 或 `node:` 引用，
CI 直接红。
