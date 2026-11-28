# AGENTS.md — packages/fs

1. **只放文件 IO 的四个动作**（读 JSON / 原子写 / 建目录 / 追加行）。放不下 glob、watch、
   业务格式解析——后者属于能力包。
2. `readJson` **不许抛**：缺失、损坏、权限不足都返回 `fallback`，错误走 `onError`。
   `projects.json` 坏掉不该让应用起不来。
3. `writeJsonAtomic` **必须原子**：临时文件 + rename；Windows 上覆盖可能失败，先删再重试。
4. 所有写操作要自动建父目录（`ensureDir`），调用方不该为了写一个文件先建三层目录。
5. 只给宿主侧用。渲染进程 import 会带上 `node:fs`——`lint:imports` 之外没有别的防线，
   所以文档与评审都要盯住。
6. 不加依赖。需要解析 YAML 的去 `@nide/yaml`，需要业务 schema 的去 `project`。
