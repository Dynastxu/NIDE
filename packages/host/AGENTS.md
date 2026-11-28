# AGENTS.md — packages/host

1. **只放宿主运行时**：路径解析、RPC 注册表、（将来的）反桥。放不下项目读取、章节解析、
   插件管理 —— 那些是各自的能力包。
2. **谁提供谁声明**：`ctx.host` 的类型只在本包 `declare module 'cordis'` 里；消费者只
   `inject: ['host']`，不许自己写形状。
3. **`env.ts` 必须是纯函数**：不读环境变量、不建目录、不碰磁盘。目录创建放在 `apply`
   或用到它的地方，并在 JSDoc 里写明副作用。
4. **RPC 不做权限判断**。权限在 `plugins` 能力里按 manifest 声明做；这里只分发。
5. **端口从配置注入**，不要 import Electron：测试用假端口（`{ postMessage, on }`）。
6. **`src/index.ts` 是宿主侧入口**。它引了 `node:path`，渲染进程不要 import 这个包。
7. 依赖只允许 `core` 与 `cordis`。出现第三个依赖先问"这是宿主运行时，还是某个能力"。
