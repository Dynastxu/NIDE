# packages/fs

**文件读写的最小集合。** 只做四件事（ADR 0022 之后新增）：

| 导出 | 作用 | 失败形态 |
| --- | --- | --- |
| `readJson(file, fallback, onError?)` | 读 JSON | 缺失 / 损坏 → 返回 `fallback`，**不抛**；错误交给 `onError` |
| `writeJsonAtomic(file, value)` | 临时文件 + rename 覆盖 | IO 错误**抛**（调用方决定是否致命） |
| `ensureDir(dir)` | 递归建目录 | 抛 |
| `appendLine(file, line)` | 追加一行（自动补 `\n`） | 抛 |
| `removeFile(file)` / `exists(path)` | 删除 / 存在判断 | 删除不存在的文件静默 |

## 为什么单独成包

三个能力（`project`、`plugins`、`preferences`）都要写 JSON，而且都需要"写一半崩掉不留
半份文件"。各写一遍的结果是三种容错策略，排障时不知道该信哪个。

## 边界

- **不做** glob、watch、路径拼接（用 `node:path`）、业务格式解析（那是能力包的事）。
- 只给宿主侧用（`node:fs`）；渲染进程不要 import。
- 没有依赖：`node:fs` / `node:path` 而已。

## 入口

```ts
import { readJson, writeJsonAtomic } from '@nide/fs'

const store = readJson(file, { projects: [] })
writeJsonAtomic(file, store)
```
