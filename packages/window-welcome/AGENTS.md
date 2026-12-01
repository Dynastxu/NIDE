# AGENTS.md — packages/window-welcome

1. **只依赖 `windows`**，不依赖 `project`：窗口包通过 RPC（`project.list` / `project.open`）
   拿数据，不 import 能力实现。
2. **数据与展示分开**：`WelcomeView` 取数据，`WelcomeContent` 纯展示；后者是单测入口。
3. **新建 / 打开按钮先禁用**：文件对话框能力（M1）落地前不要偷偷用 `prompt()` 之类的兜底。
4. **样式只作用于 `.nide-welcome*`**：不写全局选择器，颜色用 `--nide-*` 变量。
5. **默认导出是界面组件**：`gen:client-roster` 靠它生成花名册，改名要同步 `package.json`。
6. 不读磁盘、不拼项目路径：路径来自 `project.list` 的返回值。
