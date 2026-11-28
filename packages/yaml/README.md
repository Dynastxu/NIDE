# packages/yaml

**YAML 解析与序列化。** `yaml` 库（eemeli，YAML 1.2）的薄封装。

## 导出

| 导出 | 作用 |
| --- | --- |
| `parseYaml(text, file?)` | 解析文本 → `{ ok: true, value }` / `{ ok: false, error }`，**不抛** |
| `stringifyYaml(value)` | 序列化；`lineWidth: 0`，长描述不折行 |

`parseYaml` 的错误里一定有 `message`，尽量带 `line` / `col` 与 `file` —— 界面要能显示
`project.yaml:12:5`。

## 为什么封装

1. **失败不抛**：调用方按"文件坏了"处理，而不是到处 try/catch；
2. **位置统一**：错误里带行列，不用每个调用方自己从 message 里抠；
3. **序列化统一**：长描述不折行，diff 好读。

## 边界

- 这里只处理**字符串**；读写文件是 `@nide/fs` 的事。
- 不做 schema 校验：什么键合法、什么类型正确，是 `project` / `document` 的事。
- 手写解析器不再考虑：ADR 0022 明确用库（旧实现手写过"只认顶层标量"的最小版本，但新格式
  有嵌套数组，手写不划算）。

## 入口

```ts
import { parseYaml, stringifyYaml } from '@nide/yaml'

const result = parseYaml(text, 'project.yaml')
if (!result.ok) return showError(result.error)
```
