# ADR 0022 — 项目在磁盘上的形状

- 状态：草案（7 个待确认问题见文末）
- 日期：2026-11-28

## 背景

`project` 是**项目模型的所有者**：它管项目结构、配置、当前项目与最近列表。其它能力
（`document` / `content` / `git`）从 `ctx.project` 拿分区路径，而不是自己拼。

但 DESIGN 之前完全没写"一个小说项目在磁盘上长什么样"。这份 ADR 把它定下来，`project`
包才能开始实现。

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

目录名与文件名**都可以被 `project.yaml` 覆盖**：上树只是初始化时生成的默认值。

## 四个文件的形状

### `.nide/project.yaml`：项目参数

```yaml
chapter: chapter/          # 章节根
compendium: 图鉴/          # 图鉴根（用户可改成中文目录）
outline: OUTLINE.md
agents: CLAUDE.md          # 用户可改成别的文件
writing_style: WRITING-STYLE.md
```

- 所有路径**相对项目根**（不是相对 `.nide/`）。
- 缺省键取默认值；值必须是字符串，且指向项目内的相对路径（绝对路径拒绝——项目被移动
  或换机器后，绝对路径指向别处）。

### `.nide/config.yaml`：会话状态（进 `.gitignore`）

小说无关、与"这台机器"相关的状态：最近打开的章节、视图状态等。**待确认内容**。

### `.nide/.gitignore`

初始化为：

```
config.yaml
```

### `chapter/`：章节，可嵌套

目录可以有 `chapter.yaml` 声明"这一卷"：

```yaml
# chapter/卷一/chapter.yaml
name: 卷一
id: J-1        # 用户自己起
sort: 1        # 显示顺序按 sort 升序
```

```yaml
# chapter/卷一/第一章.md
```

- 目录可任意嵌套；`chapter.yaml` 可选（没有就不成卷，只是分组）。
- **待确认**：正文文件是 `.md`，那 frontmatter 归谁解析（见问题 3/6）。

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

- `field[].type` 是一套**小型类型表达式**：标量类型名（`str` / `int` / `float` /
  `bool` / `date`）或带引号的字面量，用 `|` 组成联合。**待确认语法细节**（问题 5）。

### `clue/`：线索，可嵌套

一条线索一个 YAML 文件：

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

- `related[].id` 引用**章节 id**（`chapter.yaml` 的 `id`）。
- `related[].desc` 是"这一章里它怎么体现的"。

## 解析与容错

- **用 YAML 库**，不手写解析器（旧实现手写过一版"只认顶层标量"的最小 YAML；这份草案
  里有嵌套数组，手写不划算）。选 `yaml`（eemeli，YAML 1.2，能给出行列位置）。
- JSON 用内置 `JSON`（`projects.json`、`plugins.json`）。若"json 库"指的是 schema 校验，
  再单独讨论（问题 7）。
- **严格**：未知键、类型错、路径指向项目外 → 报错，并带 `文件:行:列`。
- 单个文件坏掉不能让应用崩：`project.open` 返回失败原因，启动落到 `window-error`。

## 待确认的问题

1. **`config.yaml` 放什么**：最近打开的章节？侧栏宽度之类的视图状态？还是先留空？
2. **`.nide/.gitignore` 除了 `config.yaml` 还要忽略什么**（比如导出物、临时文件）？
3. **章节正文的命名**：`chapter/卷一/第一章.md` 就行，还是文件名就是章节名、正文里不再
   需要 frontmatter？（frontmatter 归 `document` 解析，但格式要在本 ADR 定。）
4. **id 的规则**：`id` 只在同级唯一，还是全项目唯一？（`clue.related` 要跨目录引用，
   建议**全项目唯一**。）`sort` 缺失时按什么排？
5. **`compendium` 的 type 语法**：`int | '未知'` 这个写法要支持到什么程度？是否允许
   数组（`str[]`）、嵌套对象？
6. **`clue` 与章节的引用方向**：只从线索指向章节，还是章节也可以列出"本章埋了哪些线索"？
7. **"json 库"指什么**：内置 `JSON` 就够，还是要一个带 schema 校验的（zod / arktype）？

## 后果

- 新增两个库包：`@nide/yaml`（`yaml` 的薄封装）、`@nide/fs`（读 / 原子写 JSON）。
  包数 30 → 32。
- `project` 依赖 `core`（格式类型 + 名字规则）、`host`（`ctx.host`）、`fs`、`yaml`。
- **依赖规则要改**：能力包可以依赖库（`core` / `host` / `fs` / `yaml` / `ui` / `sdk`），
  能力包之间仍然禁止互相 import。
- `document`（Markdown / frontmatter）与 `content`（章节树）都要从 `ctx.project` 拿根路径。

## 何时重看

- 需要"一个项目里多本书"→ 根目录要多一层，`project.yaml` 的位置跟着变。
- 章节正文不再是 Markdown（比如富文本 JSON）→ 本 ADR 的 `chapter` 段重写。
- `compendium` 的类型表达式复杂到需要独立语法（引用其它图鉴、嵌套对象）→ 拆出格式 ADR。
