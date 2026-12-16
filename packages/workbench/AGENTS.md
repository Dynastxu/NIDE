# AGENTS.md — packages/workbench

1. **只定义七分区，不绑定内容**：区域只是位置（editor / leftTop / leftBottom / rightTop / rightBottom / bottomLeft / bottomRight），放什么由其他能力包贡献。
2. **区域集合是契约**：`WORKBENCH_INTERFACE` 在 `ui-contracts`；加/删区域要改契约并写 ADR。
3. **布局是默认实现的自由**：第三方 UI 包可以换摆放，但七个区域必须都在（接口校验）。
4. **组合 client 能力包，但不读盘、不解析内容**：文件树用 `@nide/project/client` 的 `ProjectExplorer`，
   编辑器视图用 `@nide/editor/client` 的 `EditorFileView`，标签页外壳用 `@nide/ui` 的 `TabView`；
   工作台只持有窗口状态（展开的区、激活视图、打开的文件、选中的标签）。文件读写归 editor，
   项目结构归 project（ADR 0031）。
5. **占位不空白**：没有贡献时显示"等待内容"，否则看起来像界面挂了。
6. 默认导出是界面组件：`gen:client-roster` 靠它生成花名册。

