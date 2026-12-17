# 图鉴：图鉴本、字段类型与条目

## 背景

ADR 0022 只定了图鉴本（`compendium/<目录>/compendium.yaml`）里的 `name` 与
`field[].type` 的标量 / 字面量联合语法，没有定范围限制与条目文件格式；实现上只做了
扫描字段，界面与 CRUD 都还没有。

现在要能用图鉴：在"图鉴"下新建图鉴本（人物、物品……），每本自定义字段（名称、年龄……），
**必须有 `id` 字段**（用户填写、字符串，所有图鉴条目的 `id` 不能重复）；字段类型默认
字符串，可选整数 / 浮点数 / 布尔 / 日期等预设，并可加范围限制。

## 结论

### 图鉴本：`compendium/<目录>/compendium.yaml`

```yaml
name: 人物
field:
  - name: id
    type: str
  - name: 名称
    type: str
    min: 1
    max: 20
  - name: 年龄
    type: int
    min: 0
    max: 150
  - name: 评分
    type: float
    min: 0
    max: 10
  - name: 在世
    type: bool
  - name: 出生
    type: date
    min: '1900-01-01'
    max: '2025-12-31'
```

- 图鉴本名字（`name`）同时用作目录名；同名目录已存在时拒绝（`name-taken`）。
- 新建 / 编辑字段表只接受预设类型：`str`（默认）/ `int` / `float` / `bool` / `date`；
  ADR 0022 的带引号字面量联合（如 `int | '未知'`）扫描时仍然认得，但新界面不提供、也不允许
  为它设置范围。
- 字段在同一个图鉴本内不能重名；名字去首尾空白，不能为空 / 含控制字符 / 超过 64 字符。
- **`id` 字段必须存在且类型为 `str`**；界面把它固定在第一行，不能删改名字或类型。
- 范围限制用可选的 `min` / `max`（含端点），语义由字段类型决定：
  - `int` / `float`：数值范围（`int` 的边界必须是整数，`str` 的边界是非负整数长度）；
  - `str`：字符串长度范围（按 JS `length`，与输入框里的字符数一致）；
  - `date`：`YYYY-MM-DD` 的真实日历日范围；
  - `bool`：不支持范围限制。
  `min > max`、类型不匹配、非法日期都在写盘前拒绝。

### 条目：图鉴本目录里另一些 `.yaml`

```yaml
# compendium/人物/entry-m3k2a1.yaml
id: p-001
名称: 张三
年龄: 30
评分: 8.5
在世: true
出生: '2000-01-01'
```

- 一条记录一个 `.yaml`，**平铺** `id` + 各字段值；`compendium.yaml` 不是条目，嵌套目录
  里的 YAML 属于子图鉴本。YAML 解析出来的值必须与字段类型匹配（`id` / `str` / `date` 是
  字符串、`int` / `float` 是数字、`bool` 是布尔）；不认识的键、缺 `id`、空 `id` 都算错误。
- 没填的字段可以省略（YAML 里就没有那个键）；`id` 永远必填、非空（写盘前 trim）。
- **`id` 的唯一性是全部图鉴本之间**：新建 / 更新条目时在 `scan()` 的全部图鉴本条目里查重
  （更新时排除自己）；手工改坏的重复 id 也会在 `scan().errors` 里报出来（并跳过重复项）。
  图鉴条目 id 与章节 id / 线索引用是两套表，互不占用。
- 条目文件名自动生成（`entry-<时间戳 base36><序号>.yaml`），**不拿用户填的 id 当文件名**：
  id 是任意非空字符串（可能含非法文件名字符），改 id 时也不需要连带重命名文件；条目的
  显示名取第一个非 `id` 的非空字段值（例如"名称" / "张三"），没有就退回 id。
- 新建 / 更新条目不做类型转换：`int` / `float` 要传数字、`bool` 要传布尔（界面负责把表单
  字符串转成对应值）；写盘用项目统一的 `stringifyYaml`。
- 字段改类型 / 删字段时不迁移已有条目里的旧值：文件内容不动，下一次 `scan()` 会把不匹配
  的条目报进 `errors`（不静默丢数据）。图鉴本改名 / 删除、条目引用其它图鉴这轮不做。

### 服务与界面

- `ProjectService`：`createCompendium(name, fields)`、`updateCompendiumFields(dir, fields)`、
  `createCompendiumEntry(dir, values)`、`updateCompendiumEntry(file, values)`、
  `deleteCompendiumEntry(file)`；RPC 同名挂在 `project` 命名空间。
- 界面在 `project` client（工作台"项目"面板 + 主视图）：
  - 右键"图鉴"分组行 → 新建图鉴本：弹窗填名称 + 字段表（默认 `id` + 名称；可加 / 删字段、
    选类型、填范围）；右键图鉴本行 → 新建条目 / 编辑字段，双击图鉴本打开字段表。字段表弹窗
    用 `@nide/ui` 的 shadcn base Dialog / Input / Label / Button；
  - **条目编辑在主视图**：`@nide/project/client` 提供 `CompendiumEntryView` 模板，由
    `@nide/workbench` 的中间 `TabView` 作为标签内容渲染。右键条目 → 编辑条目 / 删除条目
    （删除仍先弹确认），右键图鉴本 → 新建条目，双击条目都会打开 / 切到这个主视图标签：
    新建条目开"新建条目"草稿标签（保存后标题换成条目显示名、标签记住新文件）；已有条目
    同一个 YAML 只开一个标签；文件标签与条目标签共用同一套未保存关闭确认（`onDirtyChange`
    → 关闭 icon 变实心圆点 / 未保存关闭弹窗）。主视图挂载时调 `project.scan` 取所属图鉴本
    字段表与条目值；保存按钮或 `Ctrl/Cmd+S` 调 `createCompendiumEntry` / `updateCompendiumEntry`，
    保存成功通知工作台更新标签并让左侧树重新扫描；错误（重复 id、范围不符等）显示在表单里。
  - **日期字段**：主视图用 `@nide/ui` 的 `DatePicker` 模板，参考 shadcn
    `docs/components/base/date-picker`：`PopoverTrigger` 描边 `Button` 显示日期（date-fns
    按 locale 格式化 `PPP`）+ `PopoverContent` 里的 `Calendar`（react-day-picker，base-nova
    `cn-calendar*` / `cn-popover*` 样式）；值对外仍是 `YYYY-MM-DD` 字符串，字段的 `min` /
    `max` 会禁用日历越界日期（服务仍二次校验）；已选时可清除。
- 纯规则在 `packages/project/src/domain/compendium.ts`（不碰盘），扫描在
  `structure.ts`，写盘在 `service.ts`，主视图在 `client/CompendiumEntryView.tsx`。

## 选项与代价

- **一文件一条目** vs 一本一个 YAML 数组：选前者，条目可单独删除、在文件树 / git diff 里
  可见、以后能直接引用路径；代价是扫描要枚举目录并逐个读文件，跨本唯一性需扫全部条目。
- **id 由用户填写** vs 自动生成：按需求由用户填；因此写盘前必须做跨本查重，手工改文件也
  要在 `scan().errors` 里查重。代价是重命名 id 需要手工维护，暂不提供自动迁移引用。
- **保留旧联合类型只读**：不破坏已有手写 `compendium.yaml`；新界面不写它，避免范围校验的
  语义不清。
- **范围由字段类型定义 `min` / `max`**：不新增 `minLength` / `maxLength` 等键，YAML 更短；
  代价是字符串字段的 `min` / `max` 是长度而不是字典序，界面用占位符和提示说明。

## 何时重看

- 需要字段数组 / 嵌套对象 / 引用其它图鉴条目（如"师傅: p-001"）→ 扩展类型系统。
- 需要条目互相引用并在改 id 时级联更新 → 单独设计引用解析与迁移。
- 需要图鉴本改名 / 删除、或字段改名时迁移条目键 → 先在 `project` 加结构操作与确认流程。
