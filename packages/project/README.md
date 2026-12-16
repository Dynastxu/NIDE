# packages/project

**项目模型与项目结构化内容。** `ctx.project`：项目配置（`.nide/project.yaml`）、当前项目、最近列表（ADR 0022）；章节 / 卷 / 图鉴 / 线索的扫描、骨架新建与结构校验（ADR 0029：不再拆 `document` / `content` 包）。**文本文件的读写归 `@nide/editor`**（ADR 0031）。

## 负责什么

| 做 | 不做 |
| --- | --- |
| 读 `project.yaml`：五个键、默认值、未知键/绝对路径/`..` 都拒绝 | 不读章节正文内容 |
| `open(path)`：校验路径 → 是目录 → 有配置 → YAML 合法 → 配置合法 | 不解析 frontmatter |
| `create(root)`：建 `.nide/project.yaml`、`.nide/.gitignore`、`chapter/` `compendium/` `clue/`，然后打开它 | 不改已有项目（`exists`） |
| `close()`：清当前，最近列表保留 | 不碰窗口 |
| `createChapter()`：章节根下新建空 `.md` + 同名 `.yaml`；默认"未命名章节"，重名递增后缀；写失败清掉半对文件 | 不改已有文件、不重新扫描 |
| `projects.json`：最近列表（去重、置顶、上限 20）+ 当前项目 | |
| 事件：`project/opened`、`project/closed` | |
| RPC：`project.list` / `current` / `config` / `open` / `close` / `scan` / `create` / `createChapter` | |

| `scan()`：章节树（卷 `chapter.yaml`、每章 `.md` + 同级 `.yaml`）、图鉴字段、线索与引用校验 | 不渲染、不写盘 |

## 结构

| 文件 | 内容 |
| --- | --- |
| `src/domain/config.ts` | 配置契约：默认值、`parseProjectConfig`、`serializeProjectConfig`、`resolveProjectPaths`（纯函数） |
| `src/domain/store.ts` | `projects.json`：容错解析、去重、置顶、上限 |
| `src/service.ts` | `ProjectService`：open / close / current / list / config / create / scan / createChapter；不碰 Cordis |
| `src/host/index.ts` | 插件：`declare module 'cordis'` + `provide('project')` + RPC |
| `src/client/ProjectExplorer.tsx` | 工作台文件树视图（用 `@nide/ui` 的 `Tree`）；右键菜单的"新建章节"调 `project.createChapter` |

## 边界

- 依赖：`core`（名字规则）、`host`（`ctx.host`）、`fs`（原子写）、`yaml`、`cordis`。
- **服务层不 import cordis**：事件通过注入的 `emit` 回调发出，单测不需要建树。
- 失败不改状态：`open` 任何一步失败都保留原来的当前项目，也不写 `projects.json`。

## 入口

```ts
import { ProjectService, parseProjectConfig } from '@nide/project'
import projectPlugin from '@nide/project/host'
```

