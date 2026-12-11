# AGENTS.md — packages/workbench

1. **只定义七分区，不绑定内容**：区域只是位置（editor / leftTop / leftBottom / rightTop / rightBottom / bottomLeft / bottomRight），放什么由其他能力包贡献。
2. **区域集合是契约**：`WORKBENCH_INTERFACE` 在 `ui-contracts`；加/删区域要改契约并写 ADR。
3. **布局是默认实现的自由**：第三方 UI 包可以换摆放，但七个区域必须都在（接口校验）。
4. **不依赖业务能力包**：git / editor / project 不在这里 import；它们往这里贡献。
5. **占位不空白**：没有贡献时显示"等待内容"，否则看起来像界面挂了。
6. 默认导出是界面组件：`gen:client-roster` 靠它生成花名册。

