import path from 'node:path'

/**
 * `.nide/project.yaml` 的契约（ADR 0022）。
 *
 * 纯函数：不读文件、不碰磁盘。文件读写由 `store` / `service` 负责。
 */

/** 项目参数（内存里的形状，键名用 camelCase）。 */
export interface ProjectConfig {
  /** 章节根（相对项目根） */
  chapter: string
  /** 图鉴根 */
  compendium: string
  /** 大纲文件 */
  outline: string
  /** 给 AI 的约定文件 */
  agents: string
  /** 写作风格文件 */
  writingStyle: string
}

/** 默认值：初始化项目时写进 `project.yaml`。 */
export const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  chapter: 'chapter/',
  compendium: 'compendium/',
  outline: 'OUTLINE.md',
  agents: 'AGENTS.md',
  writingStyle: 'WRITING-STYLE.md'
}

/** YAML 里的键 → 内存字段。 */
const KEY_MAP = {
  chapter: 'chapter',
  compendium: 'compendium',
  outline: 'outline',
  agents: 'agents',
  writing_style: 'writingStyle'
} as const

/** 解析结果。 */
export type ConfigParseResult =
  { ok: true; config: ProjectConfig } | { ok: false; errors: readonly string[] }

/**
 * 解析 `project.yaml` 的内容。
 *
 * 规则：
 * - 未知键算错误（拼错的键比"少一个键"更危险，悄悄忽略会让人以为改生效了）；
 * - 值必须是非空字符串；
 * - 值必须是**相对路径**：绝对路径（`/x`、`C:\x`）拒绝 —— 项目被移动或换机器后会指向别处；
 * - 值不能跑出项目根（`..`）。
 *
 * 缺省的键取默认值。
 *
 * @param value - YAML 解析出来的值
 * @returns 解析结果；`ok: false` 时 `errors` 里是给人看的说明
 */
export function parseProjectConfig(value: unknown): ConfigParseResult {
  if (value === null || value === undefined)
    return { ok: true, config: { ...DEFAULT_PROJECT_CONFIG } }
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, errors: ['project.yaml 必须是「键: 值」的映射'] }
  }

  const errors: string[] = []
  const config: ProjectConfig = { ...DEFAULT_PROJECT_CONFIG }
  const source = value as Record<string, unknown>

  for (const [key, raw] of Object.entries(source)) {
    const field = KEY_MAP[key as keyof typeof KEY_MAP]
    if (!field) {
      errors.push(`未知键 ${key}（只认 ${Object.keys(KEY_MAP).join(' / ')}）`)
      continue
    }
    if (typeof raw !== 'string' || raw.trim() === '') {
      errors.push(`${key} 必须是非空字符串`)
      continue
    }
    const problem = relativePathProblem(raw)
    if (problem) {
      errors.push(`${key} ${problem}`)
      continue
    }
    config[field] = raw.trim()
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, config }
}

/**
 * 把内存形状转成要写进 `project.yaml` 的值（键名 snake_case）。
 *
 * @param config - 项目配置
 * @returns 可直接交给 `stringifyYaml` 的值
 */
export function serializeProjectConfig(config: ProjectConfig): Record<string, string> {
  return {
    chapter: config.chapter,
    compendium: config.compendium,
    outline: config.outline,
    agents: config.agents,
    writing_style: config.writingStyle
  }
}

/**
 * 把配置里的相对路径解析成绝对路径。
 *
 * @param root - 项目根
 * @param config - 项目配置
 * @returns 各分区的绝对路径
 */
export function resolveProjectPaths(
  root: string,
  config: ProjectConfig
): {
  chapterDir: string
  compendiumDir: string
  outlineFile: string
  agentsFile: string
  styleFile: string
} {
  return {
    chapterDir: path.resolve(root, config.chapter),
    compendiumDir: path.resolve(root, config.compendium),
    outlineFile: path.resolve(root, config.outline),
    agentsFile: path.resolve(root, config.agents),
    styleFile: path.resolve(root, config.writingStyle)
  }
}

/**
 * 检查一个值能不能当"项目内的相对路径"。
 *
 * @param raw - 配置里的原始值
 * @returns 有问题时返回原因；没问题时返回 `null`
 */
function relativePathProblem(raw: string): string | null {
  if (path.isAbsolute(raw)) return '必须是相对项目根的路径，不能是绝对路径'
  if (/^[a-zA-Z]:[\\/]/.test(raw)) return '必须是相对项目根的路径，不能带盘符'
  if (raw.split(/[\\/]/).includes('..')) return '不能包含 ..（会跑出项目根）'
  return null
}
