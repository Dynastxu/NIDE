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
| `renameChapter(id, newName)`：`.md` 与同名 `.yaml` 一起改名并更新 yaml 里的 `name`；校验空名 / 路径分隔符 / Windows 非法字符 / 保留名 `chapter` / 重名；写失败尽量回滚 | 不改 id、不重新扫描 |
| `deleteChapter(id)`：删掉这一章的 `.md` 与同名 `.yaml` | 不删目录、不碰已打开标签 |
| `createCompendium(name, fields)`：在 `compendium/` 下建图鉴本目录 + `compendium.yaml`；字段必须含 `id`（`str`），类型预设 `str` / `int` / `float` / `bool` / `date`，可带 `min` / `max` 范围（ADR 0033） | 不重命名 / 删除图鉴本 |
| `updateCompendiumFields(dir, fields)`：只重写 `compendium.yaml` 的 `name` / `field[]`；旧条目值不迁移 | 不改目录名、不改旧条目 |
| `createCompendiumEntry(dir, values)` / `updateCompendiumEntry(file, values)`：条目一个 `.yaml`（平铺 `id` + 字段值）；`id` 用户填写、非空字符串、全部图鉴本间唯一；校验类型与范围 | 不做类型转换；不级联更新引用 |
| `deleteCompendiumEntry(file)`：删一个条目的 `.yaml` | 不删图鉴本 / 其它条目 |
| `projects.json`：最近列表（去重、置顶、上限 20）+ 当前项目 | |
| 事件：`project/opened`、`project/closed` | |
| RPC：`project.list` / `current` / `config` / `open` / `close` / `scan` / `create` / `createChapter` / `renameChapter` / `deleteChapter` / `createCompendium` / `updateCompendiumFields` / `createCompendiumEntry` / `updateCompendiumEntry` / `deleteCompendiumEntry` | |

| `scan()`：章节树（卷 `chapter.yaml`、每章 `.md` + 同级 `.yaml`）、图鉴本（`compendium.yaml` 字段 + 同目录条目 `.yaml`，校验类型 / 范围 / 跨图鉴本 id 唯一）、线索与引用校验 | 不渲染、不写盘 |

## 结构

| 文件 | 内容 |
| --- | --- |
| `src/domain/config.ts` | 配置契约：默认值、`parseProjectConfig`、`serializeProjectConfig`、`resolveProjectPaths`（纯函数） |
| `src/domain/store.ts` | `projects.json`：容错解析、去重、置顶、上限 |
| `src/domain/compendium.ts` | 图鉴纯规则：字段预设类型、`min` / `max` 范围语义、`id` 必填、条目值类型校验、显示名 |
| `src/service.ts` | `ProjectService`：open / close / current / list / config / create / scan / 章节 CRUD / 图鉴本与条目 CRUD；不碰 Cordis |
| `src/host/index.ts` | 插件：`declare module 'cordis'` + `provide('project')` + RPC |
| `src/client/ProjectExplorer.tsx` | 工作台文件树视图（用 `@nide/ui` 的 `Tree`）；右键菜单上下文相关："章节"分组 → 新建章节 / 章节行 → 重命名·删除；"图鉴"分组 → 新建图鉴本 / 图鉴本行 → 新建条目·编辑字段 / 条目行 → 编辑·删除（条目编辑请求通过 `onOpenCompendiumEntry` 交给工作台在主视图打开；`refreshToken` 让树在保存后重扫） |
| `src/client/CompendiumDialogs.tsx` | 图鉴本字段表（新建 / 编辑字段）与删除条目确认两个 shadcn Dialog；字段类型下拉、范围输入；错误留在弹窗 |
| `src/client/CompendiumEntryView.tsx` | 图鉴条目编辑主视图（`CompendiumEntryView` 模板，工作台中间标签区渲染）：挂载 `project.scan` 取字段表 / 条目；按字段类型渲染 Input / 布尔下拉 / `@nide/ui` 的 `DatePicker`；保存（或 Ctrl/Cmd+S）调条目 RPC，`onDirtyChange` 上报未保存，`onSaved` 通知工作台更新标签与重扫树 |
| `src/client/ProjectTitleBarView.tsx` / `project-menus.tsx` / `project-actions.ts` | 项目窗口标题栏贡献：左侧“当前项目 / 最近项目”下拉（`titleBarViews`，left / priority 100，仅 `window-workbench` 渲染）与顶栏“项目”菜单（`menus`，priority 100；“打开项目…” `Mod+O`、“新建项目…” `Mod+Shift+N`）；打开 / 新建成功后开 `window-workbench`（ADR 0034） |

## 边界

- 依赖：`core`（名字规则）、`host`（`ctx.host`）、`fs`（原子写）、`yaml`、`cordis`。
- **服务层不 import cordis**：事件通过注入的 `emit` 回调发出，单测不需要建树。
- 失败不改状态：`open` 任何一步失败都保留原来的当前项目，也不写 `projects.json`。

## 入口

```ts
import { ProjectService, parseProjectConfig } from '@nide/project'
import projectPlugin from '@nide/project/host'
```

