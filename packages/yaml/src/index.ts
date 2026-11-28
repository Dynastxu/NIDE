import { parseDocument, stringify } from 'yaml'

/**
 * YAML 的唯一入口：`yaml` 库的薄封装。
 *
 * 为什么不直接用 `yaml`：项目里要统一三件事——
 * 1. **失败不抛**：解析错误变成 {@link YamlParseResult} 的 `ok: false`，调用方按"文件坏了"
 *    处理，而不是满屏 try/catch；
 * 2. **带位置**：错误里一定有 `line` / `col`，界面能指到 `project.yaml:12:5`；
 * 3. **序列化格式统一**：`lineWidth: 0`，长描述不被折行（小说的字段值通常很长）。
 *
 * 这里只处理字符串；读写文件是 `@nide/fs` 的事。
 */

/** 解析失败的原因。 */
export interface YamlParseError {
  /** 原始错误信息（已含 yaml 库的行列提示） */
  message: string
  /** 行号（从 1 开始；拿不到时缺省） */
  line?: number
  /** 列号（从 1 开始；拿不到时缺省） */
  col?: number
  /** 文件名，方便直接显示 `文件:行:列` */
  file?: string
}

/** 解析结果：成功带值，失败带位置。 */
export type YamlParseResult = { ok: true; value: unknown } | { ok: false; error: YamlParseError }

/**
 * 解析一段 YAML 文本。
 *
 * 空文本返回 `{ ok: true, value: null }`（空文件等于"没有内容"，不是错误）。
 *
 * @param text - YAML 文本
 * @param file - 文件名（只用于错误信息）
 * @returns 解析结果；**不抛错**
 */
export function parseYaml(text: string, file?: string): YamlParseResult {
  const document = parseDocument(text, { prettyErrors: true })

  const first = document.errors[0]
  if (first) {
    const position = first.linePos?.[0]
    return {
      ok: false,
      error: { message: first.message, line: position?.line, col: position?.col, file }
    }
  }

  return { ok: true, value: document.toJS() ?? null }
}

/**
 * 把值序列化成 YAML 文本。
 *
 * 用 `lineWidth: 0` 关掉折行：小说里的 `desc` 可能很长，折行后人读起来更费劲，
 * 也会让 diff 变得难看出改了什么。
 *
 * @param value - 可序列化的值
 * @returns YAML 文本（结尾带换行）
 */
export function stringifyYaml(value: unknown): string {
  return stringify(value, { lineWidth: 0 })
}
