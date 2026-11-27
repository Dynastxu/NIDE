# packages/plugins

**插件系统本身。** 它也是一个能力包（ADR 0009）：host 半提供 `ctx.plugins`，client 半是
插件管理界面。

注意：这个包**不是**"内置插件目录"。内置插件与第三方插件都是普通能力包，这里只负责
发现、启停、贡献点、权限与存储。

## host 半：`ctx.plugins`

| 职责 | 说明 |
| --- | --- |
| 清单 | 扫描内置（`packages/*`，需声明 `nide.plugin`）与用户（`userData/plugins`） |
| 启停 | 状态落盘到 `userData/plugins.json`；禁用后它的贡献点消失 |
| 贡献点 | 视图、设置页、语言包 —— 只读 `nide.plugin.contributes` 声明的部分 |
| 权限 | 展开 `permissions`，在 RPC 上拦未声明的调用（插件调用带 `caller.pluginId`） |
| 存储 | 每插件一个命名空间（`<userData>/plugin-storage/<id>.json`），同步视图 + 合并写盘 |

## client 半

插件管理界面：列表、启用/禁用、安装（选目录）、卸载、后端运行状态、事件与贡献点一览。

## 边界

- 依赖：`core`；client 半可依赖 `ui` / `sdk`。
- **不 import 任何具体插件的实现**。插件是数据（`package.json` 的 `nide.plugin` + 入口路径），不是 import。
- 不改插件代码：安装 = 复制目录 + 校验 `nide.plugin` + 重扫。

## 元数据（`package.json` 的 `nide.plugin`，ADR 0019）

一个插件的 id / 权限 / 贡献点 / 后端入口都在 `package.json` 里，**没有单独的 `manifest.json`**：

```json
"nide": {
  "plugin": {
    "id": "demo",
    "name": "示例插件",
    "permissions": ["fs:project", "network"],
    "contributes": { "views": [], "settings": [], "locales": [] },\n    "backend": "./src/backend/index.ts"
  }
}
```

字段只增不删；删字段要写 ADR 并给迁移。

