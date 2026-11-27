# AGENTS.md — packages/sdk

## 硬约束

1. 不 import `host` / `apps`。插件永远拿不到宿主实现，只能调 RPC。
2. 导出面**只增不删**：删一个导出就是插件的破坏性变更，要走 ADR。
3. 每个导出都要有 JSDoc 一句话说明 —— 这个包的文件直接变成插件作者的文档。
4. 不在这里实现能力。这里只有"怎么调宿主"的胶水；实现要么在 host，要么在 `ui`。

## 加一个 API

1. 先问：**第三方插件需要它吗？** 不需要 → 放 `ui` 或窗口目录。
2. 需要 → 在这里加方法，并在 host 侧对应 namespace 上加 handler。
3. 权限：调用会自动带 `caller.pluginId`，host 的 `plugins` 能力按 `nide.plugin.permissions` 判断。
   加新能力时同步设计权限点（`nide.plugin.permissions`）。
4. 补 `packages/sdk/test` 里的用法示例，保证 API 的形状能跑通。

## 检查

```bash
pnpm typecheck
pnpm vitest run packages/sdk
```


