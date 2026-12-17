# ADR 0022 — 项目在磁盘上的形状

- 状态：已采纳
- 日期：2026-11-28
- 修订：ADR 0029（2026-12-16）——项目结构化内容归 `project`，不再拆 `document` / `content`；本 ADR 中把读取分给这两个包的表述作废。

## 背景

`project` 是**项目模型与项目结构化内容的所有者**（ADR 0029）：它管项目配置、当前项目、最近列表，也管章节 / 卷 / 图鉴 / 线索的扫描、新建、正文读写、改名与删除。其它能力（如 `git`）需要时从 `ctx.project` 拿分区路径，而不是自己拼。

DESIGN 之前没写"一个小说项目在磁盘上长什么样"。这份 ADR 把它定下来。

## 结论：目录树

```
<项目根>/
  .nide/
    project.yaml     项目参数（进版本库）
    config.yaml      会话状态（小说无关，可被 git 忽略）
    .gitignore
  chapter/           章节，可嵌套文件夹
  compendium/        图鉴
  clue/              线索
  OUTLINE.md         大纲
  AGENTS.md
  WRITING-STYLE.md   写作风格
```

目录名与文件名**都可以被 `project.yaml` 覆盖**：上面只是初始化时生成的默认值。

`.nide/.gitignore` 只有一行 `config.yaml`——只忽略会话状态，别的都进版本库。

## 文件的形状

### `.nide/project.yaml`：项目参数

```yaml
chapter: chapter/          # 章节根
compendium: 图鉴/          # 图鉴根（用户可改成中文目录）
outline: OUTLINE.md
agents: CLAUDE.md          # 用户可改成别的文件
writing_style: WRITING-STYLE.md
```

- 所有路径**相对项目根**（不是相对 `.nide/`）。
- 缺省键取默认值；值必须是字符串，且指向项目内的相对路径（**拒绝绝对路径**——项目被移动
  或换机器后，绝对路径指向别处）。

### `.nide/config.yaml`：会话状态（git 忽略）

小说无关、与"这台机器"相关的状态：

- 最近打开的章节（相对项目根的路径）；
- 视图状态（侧栏宽度、面板展开与否等，具体键由 `ui` 定）。

改这份文件**不发** `project/config-changed` 事件（它不影响其它能力）。

### `chapter/`：章节，可嵌套

- 目录可以有 `chapter.yaml` 声明"这一卷"：

  ```yaml
  # chapter/卷一/chapter.yaml
  name: 卷一
  id: J-1        # 用户自己起
  sort: 1        # 显示顺序按 sort 升序
  ```

- **每章两个文件，同级**：正文 `第一章.md` + 元数据 `第一章.yaml`：

  ```yaml
  # chapter/卷一/第一章.yaml
  name: 第一章
  id: C-1        # 全项目唯一
  sort: 1
  ```

  正文里**不放 frontmatter**：元数据全在 `.yaml` 里，`project` 读正文只读 `.md`。

### `compendium/`：图鉴，可嵌套

每个类别一个目录，目录里有 `compendium.yaml` 声明字段：

```yaml
# compendium/character/compendium.yaml
name: 角色图鉴
field:
  - name: 名称
    type: str
  - name: 年龄
    type: int | '未知'
```

`field[].type` 先只支持**标量类型名 + 带引号字面量的联合**：

- 标量名：`str` / `int` / `float` / `bool` / `date`；
- 字面量：`'未知'`（带引号）；
- `|` 连接，空格可有可无。

数组（`str[]`）、嵌套对象、引用其它图鉴——**先不做**，等真需要时扩展（见"何时重看"）。

> 2026-12 实现图鉴时扩充：字段项的 `min` / `max` 范围限制、必填 `id` 字段与条目 YAML
> 格式见 [ADR 0033](0033-compendium-books-and-entries.md)；旧的联合类型继续兼容扫描。

### `clue/`：线索，可嵌套

一条线索一个 YAML：

```yaml
# clue/伏笔/张癌.yaml
name: 张三癌症
desc: 张三其实得了癌症在化疗，表现在头发脱落
related:
  - id: C-3                     # 第 3 章
    desc: 假装只是头皮发炎
  - id: C-12                    # 第 12 章
    desc: 病历掉在地上，被发现了
```

- `related[].id` 引用**章节 id**（`第一章.yaml` 的 `id`）。
- 引用是**单向的**：只从线索指向章节；章节不列"本章埋了哪些线索"。

## 通用规则

- **id 全项目唯一**（章节、卷、线索都用同一套 id 空间）。`sort` 缺失时按 `id` 兜底排序。
- **解析用 `yaml` 库**（eemeli 的 `yaml`，YAML 1.2，带行列位置），不手写解析器。
- **JSON 用内置 `JSON`**（`projects.json`、`plugins.json`）。需要 schema 校验时再引库。
- **严格**：未知键、类型错、路径指向项目外 → 报错，并带 `文件:行:列`。
- **单个文件坏掉不崩应用**：`project.open` 返回失败原因，启动落到 `window-error`。

## 后果

- 新增两个库包：`@nide/yaml`（`yaml` 的薄封装）、`@nide/fs`（读 / 原子写 JSON）。
  包数 30 → 32。
- `project` 依赖 `core`（格式类型 + 名字规则）、`host`（`ctx.host`）、`fs`、`yaml`。
- **依赖规则要改**：能力包可以依赖库（`core` / `host` / `fs` / `yaml` / `ui` / `sdk`），
  能力包之间仍然禁止互相 import。
- `project` 自己读写这些内容：正文只碰 `.md`（元数据在 `.yaml`），章节根与卷结构从自己的配置解析；不再拆 `document` / `content` 包（ADR 0029）。

## 何时重看

- 需要"一个项目里多本书"→ 根目录多一层，`project.yaml` 位置跟着变。
- 章节正文不再是 Markdown（比如富文本 JSON）→ `chapter` 段重写。
- `compendium` 需要数组 / 嵌套 / 跨图鉴引用 → 扩类型语法，或拆出格式 ADR。
- 需要 `config.yaml` 之外的机器级状态（窗口位置等）→ 放 `preferences`，别塞进项目。
