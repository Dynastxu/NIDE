# AGENTS.md — packages/project

1. **配置解析是纯函数**（`domain/config.ts`）：不读文件、不碰磁盘；读写由 `service` 做。
2. **服务层不 import cordis**：事件走注入的 `emit`，测试不建树；Cordis 只在 `src/host`。
3. **`open` 失败不改状态**：任何一步失败都保留当前项目、不写 `projects.json`。
4. **`project.yaml` 只认相对路径**：绝对路径、盘符、`..` 一律拒绝（项目会被移动、会被提交）。
5. **未知键是错误**：拼错的键悄悄忽略，会让人以为改生效了。
6. **`projects.json` 坏了按空列表处理**：一条坏记录不能清空最近列表，更不能让应用起不来。
7. 不在这里扫章节树之外的东西：章节内容归 `document`，图鉴条目渲染归 `ui`/`window-*`。
8. 改 `ctx.project` 的接口 = 改所有依赖它的能力，属于破坏性变更：先写 ADR。
