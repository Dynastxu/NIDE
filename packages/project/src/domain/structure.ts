import fs from 'node:fs'
import path from 'node:path'
import { parseYaml } from '@nide/yaml'
import type { ProjectConfig } from './config.ts'
import {
  compendiumEntryLabel,
  compendiumFieldNameProblem,
  fieldRangeProblem,
  scalarTypeOf,
  validateCompendiumEntry,
  type CompendiumEntry,
  type CompendiumField
} from './compendium.ts'

/**
 * 扫描项目结构（ADR 0022 的 `chapter/`、`compendium/`、`clue/`）。
 *
 * 纯扫描：只读，不改盘。**不抛错**——坏文件、缺文件都进 `errors`，调用方决定怎么显示。
 * 每个错误带 `file`（绝对路径）与 `message`（yaml 库的错误里已经有行列）。
 */

/** 扫描发现的问题。 */
export interface ScanError {
  /** 出问题的文件/目录绝对路径 */
  file: string
  /** 给人看的说明（YAML 错误里含行列） */
  message: string
}

/** 章节树节点。 */
export type ChapterNode = VolumeNode | ChapterLeaf | ChapterGroup

/** 卷：目录里有 `chapter.yaml`。 */
export interface VolumeNode {
  kind: 'volume'
  /** 全项目唯一 id */
  id: string
  name: string
  sort: number | null
  /** 目录绝对路径 */
  dir: string
  children: ChapterNode[]
}

/** 章：`.md` + 同名 `.yaml`。 */
export interface ChapterLeaf {
  kind: 'chapter'
  id: string
  name: string
  sort: number | null
  /** 所在目录 */
  dir: string
  /** 正文文件绝对路径 */
  file: string
  /** 元数据文件绝对路径 */
  metaFile: string
}

/** 分组：没有 `chapter.yaml` 的目录。 */
export interface ChapterGroup {
  kind: 'group'
  dir: string
  children: ChapterNode[]
}

/** 图鉴本节点。 */
export interface CompendiumNode {
  kind: 'compendium'
  /** 目录绝对路径 */
  dir: string
  name: string
  fields: CompendiumField[]
  /** 本目录里的图鉴条目（不含 `compendium.yaml`） */
  entries: CompendiumEntry[]
  children: CompendiumNode[]
}

/** 线索。 */
export interface ClueNode {
  /** 文件绝对路径 */
  file: string
  name: string
  desc: string
  related: ClueReference[]
}

/** 线索里对某一章的引用。 */
export interface ClueReference {
  /** 章节 id */
  id: string
  /** 这一章里它怎么体现的 */
  desc?: string
}

/** 一次扫描的结果。 */
export interface ProjectScan {
  chapters: ChapterNode[]
  compendiums: CompendiumNode[]
  clues: ClueNode[]
  errors: ScanError[]
}

/** 线索根目录：固定 `clue/`（ADR 0022 的 project.yaml 不覆盖它）。 */
const CLUE_DIR = 'clue'

/** 合法的标量类型名。 */
const SCALAR_TYPES = new Set(['str', 'int', 'float', 'bool', 'date'])

/**
 * 扫描一个项目的结构。
 *
 * @param root - 项目根绝对路径
 * @param config - 已解析的项目配置
 * @returns 章节树、图鉴、线索与错误列表
 */
export function scanProject(root: string, config: ProjectConfig): ProjectScan {
  const errors: ScanError[] = []
  const chapterIds = new Map<string, string>()

  const chapters = scanChapters(path.resolve(root, config.chapter), errors, chapterIds)

  const clues = scanClues(path.resolve(root, CLUE_DIR), errors)
  checkReferences(clues, chapterIds, errors)

  // 图鉴条目的 id 在**全部图鉴本之间**唯一；和章节 id 是两套表
  const compendiumIds = new Map<string, string>()
  const compendiums = scanCompendiums(path.resolve(root, config.compendium), errors, compendiumIds)

  return {
    chapters,
    compendiums,
    clues,
    errors
  }
}

/**
 * 递归扫描章节目录。
 *
 * @param dir - 目录绝对路径
 * @param errors - 错误收集器
 * @param ids - 全局 id 表（id → 文件），用于查重
 * @returns 该目录下的节点
 */
function scanChapters(dir: string, errors: ScanError[], ids: Map<string, string>): ChapterNode[] {
  const entries = readDir(dir, errors)
  const nodes: ChapterNode[] = []

  for (const entry of entries) {
    const full = path.join(dir, entry)
    if (entry.startsWith('.')) continue

    if (isDirectory(full)) {
      const children = scanChapters(full, errors, ids)
      const metaFile = path.join(full, 'chapter.yaml')
      if (fs.existsSync(metaFile)) {
        const meta = readMapping(metaFile, errors, ['name', 'id', 'sort'])
        if (!meta) continue
        const id = stringField(meta, 'id', metaFile, errors)
        const name = stringField(meta, 'name', metaFile, errors)
        if (!id || !name) continue
        registerId(id, metaFile, ids, errors)
        nodes.push({
          kind: 'volume',
          id,
          name,
          sort: numberField(meta, 'sort'),
          dir: full,
          children
        })
      } else if (children.length > 0) {
        nodes.push({ kind: 'group', dir: full, children })
      }
      continue
    }

    if (entry.toLowerCase().endsWith('.md')) {
      if (path.basename(entry, path.extname(entry)) === 'chapter') {
        errors.push({
          file: path.join(dir, entry),
          message: '正文文件不能叫 chapter.md（与卷元数据重名）'
        })
        continue
      }
      const metaFile = path.join(dir, `${path.basename(entry, path.extname(entry))}.yaml`)
      if (!fs.existsSync(metaFile)) {
        errors.push({
          file: path.join(dir, entry),
          message: '缺少同名 .yaml（每章 .md + .yaml 必须成对）'
        })
        continue
      }
      const meta = readMapping(metaFile, errors, ['name', 'id', 'sort'])
      if (!meta) continue
      const id = stringField(meta, 'id', metaFile, errors)
      const name = stringField(meta, 'name', metaFile, errors)
      if (!id || !name) continue
      registerId(id, metaFile, ids, errors)
      nodes.push({
        kind: 'chapter',
        id,
        name,
        sort: numberField(meta, 'sort'),
        dir,
        file: path.join(dir, entry),
        metaFile
      })
      continue
    }

    if (entry.toLowerCase().endsWith('.yaml')) {
      // `chapter.yaml` 是卷的元数据，不参与「每章 .md + .yaml 成对」的检查
      if (entry === 'chapter.yaml') continue
      const body = `${path.basename(entry, path.extname(entry))}.md`
      if (!fs.existsSync(path.join(dir, body))) {
        errors.push({
          file: path.join(dir, entry),
          message: '缺少同名 .md（每章 .md + .yaml 必须成对）'
        })
      }
    }
  }

  return nodes
}

/**
 * 递归扫描图鉴目录。
 *
 * 带 `compendium.yaml` 的目录是一个图鉴本：读 `name` / `field[]`，再读同目录里的条目
 * `.yaml`。没有 `compendium.yaml` 的目录只是容器，递归把子图鉴本冒泡上来。
 *
 * @param dir - 目录绝对路径
 * @param errors - 错误收集器
 * @param ids - 全部图鉴条目的 id 表（跨图鉴本查重）
 * @returns 图鉴本节点
 */
function scanCompendiums(
  dir: string,
  errors: ScanError[],
  ids: Map<string, string>
): CompendiumNode[] {
  const entries = readDir(dir, errors)
  const nodes: CompendiumNode[] = []

  for (const entry of entries) {
    if (entry.startsWith('.')) continue
    const full = path.join(dir, entry)
    if (!isDirectory(full)) continue

    const metaFile = path.join(full, 'compendium.yaml')
    if (fs.existsSync(metaFile)) {
      const meta = readMapping(metaFile, errors, ['name', 'field'])
      const name = meta ? stringField(meta, 'name', metaFile, errors) : undefined
      const fields = meta ? parseFields(meta.field, metaFile, errors) : []
      const idField = fields.find((field) => field.name === 'id')
      const idProblem = !idField
        ? '图鉴必须包含 id 字段（type: str）'
        : idField.type !== 'str'
          ? 'id 字段的类型必须是 str'
          : null
      if (idProblem) errors.push({ file: metaFile, message: idProblem })
      if (meta && name) {
        const bookEntries =
          idProblem === null ? scanCompendiumEntries(full, fields, ids, errors) : []
        nodes.push({
          kind: 'compendium',
          dir: full,
          name,
          fields,
          entries: bookEntries,
          children: []
        })
      }
    }

    const children = scanCompendiums(full, errors, ids)
    if (!fs.existsSync(metaFile) && children.length > 0) {
      nodes.push(...children)
    }
  }

  return nodes
}

/**
 * 扫描一个图鉴本目录里的条目 `.yaml`（`compendium.yaml` 除外）。
 *
 * @param dir - 图鉴本目录绝对路径
 * @param fields - 该图鉴本的字段定义
 * @param ids - 全局图鉴条目 id 表
 * @param errors - 错误收集器
 * @returns 合法条目
 */
function scanCompendiumEntries(
  dir: string,
  fields: readonly CompendiumField[],
  ids: Map<string, string>,
  errors: ScanError[]
): CompendiumEntry[] {
  const result: CompendiumEntry[] = []
  for (const entry of readDir(dir, errors)) {
    if (entry === 'compendium.yaml' || entry.startsWith('.')) continue
    if (!/\.ya?ml$/i.test(entry)) continue
    const file = path.join(dir, entry)
    if (isDirectory(file)) continue

    const meta = readMapping(file, errors, [], false)
    if (!meta) continue
    const validation = validateCompendiumEntry(fields, meta)
    if (!validation.ok) {
      errors.push({ file, message: validation.detail })
      continue
    }
    const id = validation.values.id
    if (typeof id !== 'string') continue
    const existing = ids.get(id)
    if (existing) {
      errors.push({ file, message: `图鉴条目 id ${id} 重复（已在 ${existing} 声明）` })
      continue
    }
    ids.set(id, file)
    result.push({
      file,
      id,
      values: validation.values,
      label: compendiumEntryLabel(fields, validation.values)
    })
  }
  return result
}

/**
 * 解析图鉴字段列表（ADR 0033）。
 *
 * @param value - `field` 的原始值
 * @param file - 所属文件（错误信息用）
 * @param errors - 错误收集器
 * @returns 合法字段；坏条目被跳过并记一条错误
 */
function parseFields(value: unknown, file: string, errors: ScanError[]): CompendiumField[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    errors.push({ file, message: 'field 必须是数组' })
    return []
  }

  const fields: CompendiumField[] = []
  const names: string[] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      errors.push({ file, message: 'field 的每一项必须是 { name, type, min?, max? }' })
      continue
    }
    const record = item as Record<string, unknown>
    for (const key of Object.keys(record)) {
      if (!['name', 'type', 'min', 'max'].includes(key)) {
        errors.push({ file, message: `字段的未知键 ${key}` })
      }
    }
    if (typeof record.name !== 'string' || record.name.trim() === '') {
      errors.push({ file, message: 'field[].name 必须是非空字符串' })
      continue
    }
    const name = record.name.trim()
    const nameProblem = compendiumFieldNameProblem(name, names)
    if (nameProblem) {
      errors.push({ file, message: nameProblem })
      continue
    }
    if (typeof record.type !== 'string' || record.type.trim() === '') {
      errors.push({ file, message: `字段 ${name} 缺少 type` })
      continue
    }
    const type = record.type.trim()
    const problem = typeExpressionProblem(type)
    if (problem) {
      errors.push({ file, message: `字段 ${name} 的 type：${problem}` })
      continue
    }
    const field: CompendiumField = { name, type }
    if (record.min !== undefined) field.min = record.min as number | string
    if (record.max !== undefined) field.max = record.max as number | string
    if (scalarTypeOf(type) !== null) {
      const rangeProblem = fieldRangeProblem(field)
      if (rangeProblem) {
        errors.push({ file, message: rangeProblem })
        continue
      }
    } else if (record.min !== undefined || record.max !== undefined) {
      errors.push({ file, message: `字段 ${name} 的类型 ${type} 不支持范围限制` })
      continue
    }
    fields.push(field)
    names.push(name)
  }
  return fields
}

/**
 * 检查类型表达式：标量名或带引号字面量，用 `|` 连接。
 *
 * @param expression - 例如 `int | '未知'`
 * @returns 有问题时返回原因；没问题返回 `null`
 */
export function typeExpressionProblem(expression: string): string | null {
  const parts = expression
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part !== '')
  if (parts.length === 0) return '不能为空'

  for (const part of parts) {
    if (SCALAR_TYPES.has(part)) continue
    if (/^'[^']*'$/.test(part) || /^"[^"]*"$/.test(part)) continue
    return `不认识的类型 "${part}"（只认 ${[...SCALAR_TYPES].join(' / ')} 或带引号的字面量）`
  }
  return null
}

/**
 * 递归扫描线索目录。
 *
 * @param dir - 目录绝对路径
 * @param errors - 错误收集器
 * @returns 线索列表
 */
function scanClues(dir: string, errors: ScanError[]): ClueNode[] {
  const entries = readDir(dir, errors)
  const clues: ClueNode[] = []

  for (const entry of entries) {
    if (entry.startsWith('.')) continue
    const full = path.join(dir, entry)

    if (isDirectory(full)) {
      clues.push(...scanClues(full, errors))
      continue
    }
    if (!entry.toLowerCase().endsWith('.yaml')) continue

    const meta = readMapping(full, errors, ['name', 'desc', 'related'])
    if (!meta) continue
    const name = stringField(meta, 'name', full, errors)
    const desc = typeof meta.desc === 'string' ? meta.desc : ''
    if (!name) continue
    clues.push({ file: full, name, desc, related: parseReferences(meta.related, full, errors) })
  }

  return clues
}

/**
 * 解析线索的 `related` 列表。
 *
 * @param value - 原始值
 * @param file - 所属文件
 * @param errors - 错误收集器
 * @returns 引用列表
 */
function parseReferences(value: unknown, file: string, errors: ScanError[]): ClueReference[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    errors.push({ file, message: 'related 必须是数组' })
    return []
  }

  const references: ClueReference[] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null) {
      errors.push({ file, message: 'related 的每一项必须是 { id, desc? }' })
      continue
    }
    const record = item as Record<string, unknown>
    if (typeof record.id !== 'string' || record.id === '') {
      errors.push({ file, message: 'related[].id 必须是非空字符串' })
      continue
    }
    references.push({
      id: record.id,
      desc: typeof record.desc === 'string' ? record.desc : undefined
    })
  }
  return references
}

/**
 * 检查线索引用的章节 id 是否存在。
 *
 * @param clues - 线索列表
 * @param ids - 章节 id 表
 * @param errors - 错误收集器
 */
function checkReferences(
  clues: readonly ClueNode[],
  ids: Map<string, string>,
  errors: ScanError[]
): void {
  for (const clue of clues) {
    for (const reference of clue.related) {
      if (!ids.has(reference.id)) {
        errors.push({ file: clue.file, message: `引用了不存在的章节 id ${reference.id}` })
      }
    }
  }
}

/**
 * 读一个 YAML 映射（顶层必须是对象）。
 *
 * @param file - 文件绝对路径
 * @param errors - 错误收集器
 * @param allowed - 允许的键（其余算错误）
 * @returns 映射；读不出来时返回 `undefined`
 */
function readMapping(
  file: string,
  errors: ScanError[],
  allowed: readonly string[],
  checkUnknown = true
): Record<string, unknown> | undefined {
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (error) {
    errors.push({ file, message: `读不了文件：${String(error)}` })
    return undefined
  }

  const parsed = parseYaml(text, file)
  if (!parsed.ok) {
    errors.push({ file, message: parsed.error.message })
    return undefined
  }
  if (parsed.value === null) return {}
  if (typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    errors.push({ file, message: '顶层必须是「键: 值」映射' })
    return undefined
  }

  const record = parsed.value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (checkUnknown && !allowed.includes(key)) errors.push({ file, message: `未知键 ${key}` })
  }
  return record
}

/**
 * 取必填字符串字段。
 *
 * @param record - 映射
 * @param key - 键名
 * @param file - 所属文件
 * @param errors - 错误收集器
 * @returns 字符串；缺失/类型不对时返回 `undefined` 并记错误
 */
function stringField(
  record: Record<string, unknown>,
  key: string,
  file: string,
  errors: ScanError[]
): string | undefined {
  const value = record[key]
  if (typeof value !== 'string' || value === '') {
    errors.push({ file, message: `${key} 必须是非空字符串` })
    return undefined
  }
  return value
}

/**
 * 取可选数字字段。
 *
 * @param record - 映射
 * @param key - 键名
 * @returns 数字；缺失或不是数字时返回 `null`
 */
function numberField(record: Record<string, unknown>, key: string): number | null {
  const value = record[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * 登记 id，重复时记错误。
 *
 * @param id - 服务 id
 * @param file - 声明它的文件
 * @param ids - 全局 id 表
 * @param errors - 错误收集器
 */
function registerId(id: string, file: string, ids: Map<string, string>, errors: ScanError[]): void {
  const existing = ids.get(id)
  if (existing) {
    errors.push({ file, message: `id ${id} 重复（已在 ${existing} 声明）` })
    return
  }
  ids.set(id, file)
}

/**
 * 读目录；读不出来时记错误并返回空数组。
 *
 * @param dir - 目录绝对路径
 * @param errors - 错误收集器
 * @returns 排序后的条目名
 */
function readDir(dir: string, errors: ScanError[]): string[] {
  try {
    return fs.readdirSync(dir).sort()
  } catch (error) {
    // 目录不存在不算错误（项目可能还没建这个分区）
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      errors.push({ file: dir, message: `读不了目录：${String(error)}` })
    }
    return []
  }
}

/**
 * 判断是不是目录。
 *
 * @param target - 绝对路径
 * @returns 是目录时为 `true`
 */
function isDirectory(target: string): boolean {
  try {
    return fs.statSync(target).isDirectory()
  } catch {
    return false
  }
}
