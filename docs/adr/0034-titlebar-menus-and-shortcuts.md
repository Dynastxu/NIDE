# ADR 0034 — 标题栏贡献、统一菜单与快捷键注册表

- 状态：已采纳
- 日期：2026-12-17
- 关联：ADR 0017（独立窗口）、ADR 0024 / 0025（接口与默认实现拆分）、ADR 0023（shadcn base + Lucide）

## 背景

标题栏此前只有左 / 中 / 右三个空插槽，左侧写死 `NIDE`，右侧只有窗口包通过
`titleBarActions` 注册的动作（欢迎页的设置按钮）与窗口控制按钮。实际需要类似 WebStorm 的形态：

- 最左是菜单按钮；点击后左区域切成横向菜单栏（项目 / 窗口 / …），再点切回；
- 左区域还可由能力包插入视图：项目包提供“当前项目 + 最近项目”的下拉；
- 右区域默认带设置按钮，再是窗口控制按钮；版本控制留给以后的 git 包，现在**不占位**；
- 顶栏菜单与右键菜单共用一套贡献约定：菜单有字符串 id，其他包可以往已有菜单插条目；
  条目有分组（字符串 id，不显示）、浮点 priority（越大越靠上）、可选的 icon / 快捷键 /
  操作或子菜单；组间只用分割线；
- 快捷键要有注册表防止冲突，并且**按窗口隔离**。

## 结论

### 1. 标题栏视图注册表 `titleBarViews`

放在 `@nide/ui-contracts`：每条贡献 `{ id, region: 'left'|'center'|'right', priority?, component }`，
同区域按 priority 降序（大的靠左），同权重按注册顺序；重复 id 抛错，撤销只移除自己。
`TitleBar` 接口的三段插槽保持不变（不破坏 ADR 0024 的公开契约）。

默认实现在 `@nide/ui`：`TitleBarLeading` 负责“菜单按钮 +（菜单视图 ? `AppMenubar` : 左区域视图）”；
`TitleBarSettingsButton` 是每个窗口都有的默认设置按钮，由壳放在右区域、窗口按钮左侧。
`titleBarActions` 保留给窗口包的额外右侧动作，但不再是设置按钮的唯一来源。

### 2. 菜单贡献模型 `menus`

顶栏与右键菜单共用 `MenuItem` / `MenuContribution`：

- **菜单**：`{ id, title?, priority?, items }`。同 id 再注册即合并（追加条目，更新 title / priority）；
  带 `title` 且合成后非空的才出现在顶栏，按 priority 降序，同权重按注册顺序；
  没有 `title` 的是右键菜单等非顶栏菜单。
- **条目**：`{ id, label, group?, priority?, icon?, shortcut?, action?, submenu?, disabled? }`。
  `label / title` 可以是已翻译字符串，也可以是 `(t) => t('...')`，默认 UI 渲染时用 `useT()` 求值——
  能力包在模块加载时注册菜单也能遵守“文案只经 `t()`”。
- **分组**：`group` 省略时归入默认组 `default`；组 id 不显示，组与组之间只画分割线。
  组顺序取组内最高条目 priority（高的组在上），组内再按条目 priority 降序，同权重保持注册顺序。
  子菜单递归应用同一规则。
- **快捷键**：带 `action` 的条目提供 `shortcut` 时，`MenuRegistry.register` 会以条目 id 为命令 id
  注册到快捷键表；冲突时抛 `ShortcutConflictError` 并回滚本次注册（不会留下半截菜单）。
- **右键菜单**：`Tree` 的 `menuItems` 改用同一个 `MenuItem`；`Tree.menuId` 指定菜单 id 后，
  其他包用 `menus.register({ id, items })` 即可往这个右键菜单插条目（同 id 本地条目覆盖注册表）；
  `TreeMenu` 与顶栏菜单使用同一套分组 / 排序 / 图标 / 快捷键 / 子菜单渲染约定。

默认实现在 `@nide/ui`：`src/components/ui/menubar.tsx` / `dropdown-menu.tsx` 取自 shadcn
base-nova 并改用仓库的 `cn` 与 Lucide；`AppMenubar` 是读注册表的数据驱动菜单栏模板。
`ProjectTitleBarView`（`@nide/project`）用 `DropdownMenu` 实现当前项目 + 最近项目下拉。

### 3. 快捷键注册表 `shortcutRegistry`

`ShortcutRegistry`（在 `@nide/ui-contracts`）：`register({ id, keys, run, allowInEditable? })`，
`handleKeyDown(event)`，`get / list`。规范化组合键 `Mod+Shift+O`：`Mod` 在 macOS 展开为
Cmd、其它平台展开为 Ctrl；同一组合键被不同 id 占用时抛 `ShortcutConflictError`；同 id 重复
注册视为热替换。焦点在 input / textarea / select / contenteditable（包括 Monaco 的隐藏
textarea）里时默认不触发，除非显式 `allowInEditable: true`，避免抢键盘输入。

**按窗口隔离**：每个 Electron `BrowserWindow` 是独立渲染进程 / JS realm，模块单例
`menus` / `shortcutRegistry` / `titleBarViews` 各自一份；壳只在当前 `window` 上装一个
keydown 监听。窗口包 / 能力包不需要也不允许跨窗口共享注册表。测试可直接 `new ShortcutRegistry()`
验证两个实例互不影响。

### 4. 初始贡献

- `@nide/project`：左侧 `ProjectTitleBarView`（priority 100，当前项目 + 最近项目下拉，打开最近项目
  先 `project.open` 再开 `window-workbench`）；顶栏“项目”菜单（priority 100）：“打开项目…”
  (`Mod+O`)、“新建项目…” (`Mod+Shift+N`)。
- 壳 `apps/desktop`：顶栏“窗口”菜单（priority 0）：设置 (`Mod+,`)、最小化、最大化/还原、关闭窗口；
  默认设置按钮在右区域，点开 `window-settings`。
- 版本控制（git）暂不贡献顶部视图也不留占位，等 `@nide/git` 包实现时再注册。

## 代价与边界

- 注册表是渲染进程模块单例，HMR 时需要模块在 `import.meta.hot.dispose` 撤销自己的贡献
  （`project/client/index.ts` 已处理），否则会触发“重复注册”错误。
- 菜单快捷键自动注册以条目 id 为命令 id；动态本地右键菜单条目只展示快捷键文本，不自动抢占全局按键。
- 顶栏菜单默认只列有贡献的菜单；目前是“项目 / 窗口”，不照搬 WebStorm 的全部菜单，也不做空占位。

## 何时重看

- 需要跨窗口共享命令 / 同步菜单状态（例如把设置窗口的偏好广播到所有窗口）→ 在 core/host 加命令层，
  而不是把渲染进程单例改成全局。
- 需要用户自定义快捷键或命令面板 → 扩展命令注册表并持久化到 preferences。
- 需要可勾选 / 单选 / 危险态菜单项的系统化约定 → 扩展 `MenuItem` 字段与默认渲染。
