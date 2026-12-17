# ADR 0031 — 文本文件读写归 `editor`；主视图用标签页

- 状态：已采纳
- 日期：2026-12-16
- 关联：ADR 0029（project 拥有结构化内容）、ADR 0030（vendor Monaco）、ADR 0032（TabView）

## 背景

ADR 0029 把"这些结构化文档的正文读写"也放进了 `project`。接上 Monaco 之后，实际的使用
路径是：文件树里双击一个文件 → 主视图以标签页打开 → 编辑器读正文 → 用户修改 → 保存写回。
用户明确要求：**读写文件应该交给 editor 自己**。

`project` 关心的是项目模型与结构（`project.yaml`、章节 / 卷 / 图鉴 / 线索的扫描与骨架
新建）；"把某个文件的内容读出来 / 写回去"是编辑器要的能力，放在 `project` 里会让 project
变成通用文件 IO，也让 editor 没法自己决定什么时候读、怎么保存。

## 结论

### editor 成为 host + client 两半的能力

- **host**（`@nide/editor/host`，插件 `editorPlugin`，inject `host` + `project`）注册 RPC
  命名空间 `editor`：
  - `read(path)` → `{ ok: true, text }` 或 `{ ok: false, reason, detail? }`
    （`no-project` / `invalid-path` / `outside-project` / `read-failed`）；
  - `write(path, text)` → `{ ok: true }` 或 `{ ok: false, reason, detail? }`
    （另有 `invalid-input` / `write-failed`）。
  - 只读写**当前项目根内**的 UTF-8 文本文件：`path` 可以是绝对路径或相对项目根的路径；
    越界（`..`、另一个盘、项目根自己）一律 `outside-project`，不抛错。
  - 不解析项目结构、不校验是章节还是线索 YAML——那是 `project` 的事。
- **client**：
  - `MonacoEditor`：纯外壳（不读文件），新增 `onSave`（Ctrl/Cmd+S 回调）。
  - `EditorFileView`（`path` + 可选 `language` / `label` / `onDirtyChange`）：挂载后 `editor.read`，
    编辑时维护脏标记，`Ctrl/Cmd+S` 调 `editor.write`；不渲染状态条或保存按钮，保存失败在编辑器
    右上角内联提示；未保存状态通过 `onDirtyChange` 上报，工作台据此更换标签页的关闭 icon，
    并在关闭前决定是否弹窗确认。不自己管标签页。
- `project` 回到结构职责：`scan`、`create`、`createChapter`（骨架写入是结构的一部分）；
  **不再**提供通用正文读写，未来也不加。ADR 0029 中"正文读写归 project"的表述由本 ADR
  取代，其余结论不变。

### 工作台主视图：标签页（模板在 `@nide/ui`，ADR 0032）

- `TabView` 的每个 `TabItem`：`id`、`title`、`icon`、`closeIcon`（不传用默认 ×）、
  `content`（实际视图内容，模板）、`right`（可选，选中标签时显示在标签栏右侧的自定义视图，
  模板）。`TabView` 负责标签栏、选中切换、关闭按钮、右侧自定义视图与内容区。
- 非选中标签的 `content` **保持挂载**（`hidden`），切标签不丢编辑器状态。
- 工作台（`WorkbenchView`）持有当前打开的文件列表与选中 id：双击项目树里的章节正文
  （`.md`）或线索 YAML → 以标签页打开（同一路径已打开则切过去）；关闭标签后选右邻，
  没有就选左邻；一个都没开时显示空状态提示。
- 项目树（`@nide/project/client` 的 `ProjectExplorer`）只多了一个 `onOpenFile(file)` 回调
  与树模板的 `onActivate`（双击）——它不 import editor、不读文件。

## 代价

- `@nide/editor` 现在依赖 `host` / `project` / `sdk` / `i18n` 等，但只多了一个插件与
  一个 RPC 命名空间；`project` 少了一块通用 IO。
- 标签页状态在工作台窗口内存里：重启后不恢复、不跨窗口同步；已保存时点关闭直接关，
  未保存时弹窗确认"取消 / 不保存并关闭"（还没有"保存并关闭"选项）。
  这些属于编辑会话，之后再接。

## 何时重看

- 需要重命名 / 移动文件时：那是文件系统操作而不是正文读写，优先留在 `project` 的结构
  能力或引入独立文件操作，不塞进 `editor.read/write`。
- 需要二进制 / 编码检测 / 冲突合并时：给 `editor` 的读写加参数或拆方法，并更新本 ADR。
