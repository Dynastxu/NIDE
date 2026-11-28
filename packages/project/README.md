# packages/project

**项目模型。** `ctx.project`：项目配置（`.nide/project.yaml`）、当前项目、最近列表（ADR 0022）。

## 负责什么

| 做 | 不做 |
| --- | --- |
| 读 `project.yaml`：五个键、默认值、未知键/绝对路径/`..` 都拒绝 | 不读章节内容 |
| `open(path)`：校验路径 → 是目录 → 有配置 → YAML 合法 → 配置合法 | 不读章节内容 |
| `close()`：清当前，最近列表保留 | 不建目录、不写项目文件 |
| `projects.json`：最近列表（去重、置顶、上限 20）+ 当前项目 | 不解析 frontmatter |
| 事件：`project/opened`、`project/closed` | 不碰窗口 |
| RPC：`project.list` / `current` / `config` / `open` / `close` | |

| `scan()`：章节树（卷 `chapter.yaml`、每章 `.md` + 同级 `.yaml`）、图鉴字段、线索与引用校验 | 不渲染、不写盘 |

## 结构

| 文件 | 内容 |
| --- | --- |
| `src/domain/config.ts` | 配置契约：默认值、`parseProjectConfig`、`serializeProjectConfig`、`resolveProjectPaths`（纯函数） |
| `src/domain/store.ts` | `projects.json`：容错解析、去重、置顶、上限 |
| `src/service.ts` | `ProjectService`：open / close / current / list / config；不碰 Cordis |
| `src/host/index.ts` | 插件：`declare module 'cordis'` + `provide('project')` + RPC |

## 边界

- 依赖：`core`（名字规则）、`host`（`ctx.host`）、`fs`（原子写）、`yaml`、`cordis`。
- **服务层不 import cordis**：事件通过注入的 `emit` 回调发出，单测不需要建树。
- 失败不改状态：`open` 任何一步失败都保留原来的当前项目，也不写 `projects.json`。

## 入口

```ts
import { ProjectService, parseProjectConfig } from '@nide/project'
import projectPlugin from '@nide/project/host'
```

