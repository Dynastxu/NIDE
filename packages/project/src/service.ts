import fs from 'node:fs'
import path from 'node:path'
import { projectNameFromPath } from '@nide/core/domain/project.ts'
import { parseYaml, stringifyYaml } from '@nide/yaml'
import { DEFAULT_PROJECT_CONFIG, parseProjectConfig, type ProjectConfig } from './domain/config.ts'
import { RecentProjectsStore, type ProjectRecord } from './domain/store.ts'
import {
  compendiumEntryLabel,
  validateCompendiumEntry,
  validateCompendiumFields,
  type CompendiumEntry,
  type CompendiumField
} from './domain/compendium.ts'
import {
  scanProject,
  type ChapterLeaf,
  type ChapterNode,
  type CompendiumNode,
  type ProjectScan
} from './domain/structure.ts'

/**
 * 项目服务：当前项目 + 最近列表 + 配置读取（ADR 0022）。
 *
 * 不碰 Cordis：事件通过注入的 `emit` 回调发出去，所以这一层可以直接单测。
 */

/** `project.yaml` 在项目里的位置。 */
export const PROJECT_FILE = path.join('.nide', 'project.yaml')

/** 同一毫秒内连续新建多章时，用递增序号保证 id 不同。 */
let chapterIdSequence = 0

/** 同一毫秒内连续新建多个图鉴条目时，用递增序号保证文件名不同。 */
let compendiumEntrySequence = 0

/** 新建一章的结果。 */
export type ChapterCreateResult =
  | {
      ok: true
      /** 新章：显示名、元数据 id、正文与元数据文件的绝对路径 */
      chapter: { name: string; id: string; file: string; metaFile: string }
    }
  | { ok: false; reason: 'no-project' | 'write-failed'; detail?: string }

/** 重命名一章的结果。 */
export type ChapterRenameResult =
  | { ok: true; chapter: { name: string; id: string; file: string; metaFile: string } }
  | {
      ok: false
      reason: 'no-project' | 'not-found' | 'invalid-name' | 'name-taken' | 'write-failed'
      detail?: string
    }

/** 删除一章的结果。 */
export type ChapterDeleteResult =
  | { ok: true; deleted: { id: string; name: string; file: string; metaFile: string } }
  | { ok: false; reason: 'no-project' | 'not-found' | 'write-failed'; detail?: string }

/** 新建图鉴本 / 更新字段表的结果。 */
export type CompendiumWriteResult =
  | { ok: true; compendium: { name: string; dir: string; fields: CompendiumField[] } }
  | {
      ok: false
      reason:
        | 'no-project'
        | 'not-found'
        | 'invalid-name'
        | 'invalid-fields'
        | 'name-taken'
        | 'write-failed'
      detail?: string
    }

/** 新建 / 更新图鉴条目的结果。 */
export type CompendiumEntryWriteResult =
  | { ok: true; entry: CompendiumEntry }
  | {
      ok: false
      reason: 'no-project' | 'not-found' | 'invalid-entry' | 'id-taken' | 'write-failed'
      detail?: string
    }

/** 删除图鉴条目的结果。 */
export type CompendiumEntryDeleteResult =
  | { ok: true; deleted: { file: string; id: string } }
  | { ok: false; reason: 'no-project' | 'not-found' | 'write-failed'; detail?: string }

/**
 * 规整 + 校验字段定义（去首尾空白、只留 name/type/min/max）。
 *
 * @param input - 调用方给的字段定义（可能来自渲染进程，做运行时防护）
 * @returns 合法字段，或第一条错误原因
 */
function tidyCompendiumFields(
  input: unknown
): { ok: true; fields: CompendiumField[] } | { ok: false; detail: string } {
  if (!Array.isArray(input)) return { ok: false, detail: 'field 必须是数组' }
  const fields: CompendiumField[] = []
  for (const item of input) {
    if (typeof item !== 'object' || item === null) {
      return { ok: false, detail: '字段必须是 { name, type, min?, max? }' }
    }
    const raw = item as Record<string, unknown>
    if (typeof raw.name !== 'string') return { ok: false, detail: '字段名必须是字符串' }
    if (typeof raw.type !== 'string') return { ok: false, detail: `字段 ${raw.name} 缺少类型` }
    const field: CompendiumField = { name: raw.name.trim(), type: raw.type.trim() }
    if (raw.min !== undefined) field.min = raw.min as number | string
    if (raw.max !== undefined) field.max = raw.max as number | string
    fields.push(field)
  }
  const problem = validateCompendiumFields(fields)
  return problem === null ? { ok: true, fields } : { ok: false, detail: problem }
}

/**
 * 校验图鉴本目录名（也用作目录名）。
 *
 * @param input - 用户输入的名字
 * @returns 规整后的名字；非法时为 `null`
 */
function normalizeCompendiumName(input: string): string | null {
  const name = input.trim()
  if (name === '' || name === '.' || name === '..') return null
  if (/[<>:"\\/|?*\u0000-\u001f]/u.test(name)) return null
  if (/[. ]$/u.test(name)) return null
  return name
}

/**
 * 在图鉴树里按目录找图鉴本。
 *
 * @param nodes - 图鉴树
 * @param dir - 图鉴本目录
 * @returns 找到的图鉴本；没有时为 `null`
 */
function findCompendiumNode(nodes: readonly CompendiumNode[], dir: string): CompendiumNode | null {
  const target = path.resolve(dir)
  for (const node of nodes) {
    if (path.resolve(node.dir) === target) return node
    const found = findCompendiumNode(node.children, target)
    if (found) return found
  }
  return null
}

/**
 * 递归列出所有图鉴本。
 *
 * @param nodes - 图鉴树
 * @returns 所有图鉴本（先序）
 */
function allCompendiumNodes(nodes: readonly CompendiumNode[]): CompendiumNode[] {
  return nodes.flatMap((node) => [node, ...allCompendiumNodes(node.children)])
}

/**
 * 在图鉴树里按条目文件找条目及其所属图鉴本。
 *
 * @param nodes - 图鉴树
 * @param file - 条目文件绝对路径
 * @returns 图鉴本与条目；没有时为 `null`
 */
function findCompendiumEntry(
  nodes: readonly CompendiumNode[],
  file: string
): { book: CompendiumNode; entry: CompendiumEntry } | null {
  const target = path.resolve(file)
  for (const node of nodes) {
    const entry = node.entries.find((item) => path.resolve(item.file) === target)
    if (entry) return { book: node, entry }
    const found = findCompendiumEntry(node.children, target)
    if (found) return found
  }
  return null
}

/**
 * 在章节树里按章节 id 找正文叶子（卷 / 分组不算）。
 *
 * @param nodes - 章节树
 * @param id - 章节的 id（不是树节点 id）
 * @returns 找到的章；没有时为 `null`
 */
function findChapterLeaf(nodes: readonly ChapterNode[], id: string): ChapterLeaf | null {
  for (const node of nodes) {
    if (node.kind === 'chapter') {
      if (node.id === id) return node
      continue
    }
    const found = findChapterLeaf(node.children, id)
    if (found) return found
  }
  return null
}

/**
 * 校验章节的新名字。
 *
 * 规则：去首尾空白后不能为空；不能是 `.` / `..`；不能带路径分隔符或 Windows 非法文件名
 * 字符（`<>:"/\|?*` 与控制字符）；不能以点或空格结尾；不能叫 `chapter`（与卷的
 * `chapter.yaml` 元数据重名）。
 *
 * @param input - 用户输入的名字
 * @returns 规整后的名字；非法时为 `null`
 */
function normalizeChapterName(input: string): string | null {
  const name = input.trim()
  if (name === '' || name === '.' || name === '..') return null
  if (/[<>:"\\/|?*\u0000-\u001f]/u.test(name)) return null
  if (name.toLowerCase() === 'chapter') return null
  if (/[. ]$/u.test(name)) return null
  return name
}

/** 新建项目的结果。 */
export type ProjectCreateResult =
  | ProjectOpenResult
  | {
      ok: false
      reason: 'exists' | 'write-failed'
      detail?: string
    }

/** 打开项目的结果。 */
export type ProjectOpenResult =
  | { ok: true; project: ProjectRecord; config: ProjectConfig }
  | {
      ok: false
      reason: 'missing' | 'not-a-directory' | 'missing-config' | 'invalid-config'
      detail?: string
    }

/** 服务依赖。 */
export interface ProjectServiceDeps {
  /** `projects.json` 的绝对路径 */
  file: string
  /** 事件出口（由插件接到 `ctx.emit`） */
  emit?: (event: ProjectEvent, payload: ProjectRecord | null) => void
  /** 当前时间，测试注入 */
  now?: () => number
}

/** 本能力发出的事件。 */
export type ProjectEvent = 'project/opened' | 'project/closed'

/**
 * 项目服务。
 */
export class ProjectService {
  readonly #store: RecentProjectsStore
  readonly #deps: ProjectServiceDeps
  #current: { record: ProjectRecord; config: ProjectConfig } | null = null

  /**
   * @param deps - 存储路径、事件出口、时钟
   */
  constructor(deps: ProjectServiceDeps) {
    this.#deps = deps
    this.#store = new RecentProjectsStore(deps.file)
  }

  /**
   * 最近打开的项目（最新在前）。
   *
   * @returns 记录列表
   */
  list(): readonly ProjectRecord[] {
    return this.#store.load().projects
  }

  /**
   * 当前项目。
   *
   * @returns 记录；没有打开时为 `null`
   */
  current(): ProjectRecord | null {
    return this.#current?.record ?? null
  }

  /**
   * 当前项目的配置。
   *
   * @returns 配置；没有打开时为 `null`
   */
  config(): ProjectConfig | null {
    return this.#current?.config ?? null
  }

  /**
   * 打开一个项目。
   *
   * 校验顺序：路径存在 → 是目录 → `.nide/project.yaml` 存在 → YAML 合法 → 配置合法。
   * 任何一步失败都**不改**当前项目，也不写 `projects.json`。
   *
   * @param root - 项目根路径（可以是相对路径，会 resolve）
   * @returns 结果；失败时带 `reason`，界面按它分支
   */
  open(root: string): ProjectOpenResult {
    const resolved = path.resolve(root)

    let stat: fs.Stats
    try {
      stat = fs.statSync(resolved)
    } catch {
      return { ok: false, reason: 'missing' }
    }
    if (!stat.isDirectory()) return { ok: false, reason: 'not-a-directory' }

    const configFile = path.join(resolved, PROJECT_FILE)
    let text: string
    try {
      text = fs.readFileSync(configFile, 'utf8')
    } catch {
      return { ok: false, reason: 'missing-config', detail: configFile }
    }

    const parsed = parseYaml(text, configFile)
    if (!parsed.ok) {
      return {
        ok: false,
        reason: 'invalid-config',
        detail: `${parsed.error.message}（${configFile}）`
      }
    }

    const config = parseProjectConfig(parsed.value)
    if (!config.ok) {
      return { ok: false, reason: 'invalid-config', detail: config.errors.join('；') }
    }

    const record: ProjectRecord = {
      path: resolved,
      name: projectNameFromPath(resolved),
      openedAt: this.#deps.now?.() ?? Date.now()
    }

    const data = RecentProjectsStore.remember(this.#store.load(), record)
    this.#store.save(data)
    this.#current = { record, config: config.config }
    this.#deps.emit?.('project/opened', record)
    return { ok: true, project: record, config: config.config }
  }

  /**
   * 新建一个项目：建目录、写 `.nide/project.yaml` 与 `.nide/.gitignore`，然后打开它。
   *
   * 项目名从目录名推导（`project.yaml` 只认配置键，不存名字）。
   *
   * @param root - 项目根（不存在则创建）
   * @returns 结果；已存在项目或写盘失败时 `ok: false`
   */
  create(root: string): ProjectCreateResult {
    const resolved = path.resolve(root)
    const configFile = path.join(resolved, PROJECT_FILE)

    if (fs.existsSync(configFile)) return { ok: false, reason: 'exists', detail: configFile }

    const config = ProjectService.defaultConfig()

    try {
      const dirs = [
        path.join(resolved, '.nide'),
        path.join(resolved, config.chapter),
        path.join(resolved, config.compendium),
        path.join(resolved, 'clue')
      ]
      for (const dir of dirs) fs.mkdirSync(dir, { recursive: true })

      fs.writeFileSync(
        configFile,
        stringifyYaml({
          chapter: config.chapter,
          compendium: config.compendium,
          outline: config.outline,
          agents: config.agents,
          writing_style: config.writingStyle
        }),
        'utf8'
      )
      fs.writeFileSync(path.join(resolved, '.nide', '.gitignore'), 'config.yaml\n', 'utf8')
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }

    return this.open(resolved)
  }

  /**
   * 扫描当前项目的结构（章节树 / 图鉴 / 线索）。
   *
   * 只读，不改盘；坏文件进 `errors`，不抛错。
   *
   * @returns 扫描结果；没有打开项目时为 `null`
   */
  scan(): ProjectScan | null {
    if (!this.#current) return null
    return scanProject(this.#current.record.path, this.#current.config)
  }

  /**
   * 在章节根目录下新建一章：空的 `.md` + 同名 `.yaml`（ADR 0022）。
   *
   * 名字默认"未命名章节"，与已有章节文件重名时递增后缀；id 用时间戳保证全项目不撞。
   * 写盘但不重新扫描，调用方再 `scan()` 即可看到新章。没有打开项目或写盘失败时
   * 不抛错，返回 `{ ok: false }`，并清掉写了一半的文件，不留半对。
   *
   * @returns 新章的名字、id 与两个文件的绝对路径
   */
  createChapter(): ChapterCreateResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }

    const { record, config } = this.#current
    const dir = path.join(record.path, config.chapter)

    let name = '未命名章节'
    let index = 2
    while (
      fs.existsSync(path.join(dir, `${name}.md`)) ||
      fs.existsSync(path.join(dir, `${name}.yaml`))
    ) {
      name = `未命名章节 ${index}`
      index += 1
    }

    const id = `C-${Date.now().toString(36)}${(chapterIdSequence++).toString(36)}`
    const file = path.join(dir, `${name}.md`)
    const metaFile = path.join(dir, `${name}.yaml`)

    try {
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(file, '', 'utf8')
      fs.writeFileSync(metaFile, stringifyYaml({ name, id }), 'utf8')
    } catch (error) {
      // 留下半对（只有 .md 或只有 .yaml）会被扫描当成坏章，写失败就清干净
      try {
        fs.rmSync(file, { force: true })
        fs.rmSync(metaFile, { force: true })
      } catch {
        // 清理失败也没别的办法，报原始错误
      }
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }

    return { ok: true, chapter: { name, id, file, metaFile } }
  }

  /**
   * 重命名一章：把 `.md` 与同名 `.yaml` 一起改名，并更新 `.yaml` 里的 `name`（ADR 0022）。
   *
   * 新名字按 {@link normalizeChapterName} 校验；同目录已有同名 `.md` 或 `.yaml` 时拒绝
   * （`name-taken`）。名字没变时不写盘直接成功。写盘失败会尽量把文件改回去，不抛错。
   *
   * @param id - 章节 id（`chapter.yaml` / 同名 `.yaml` 里的 id，不是树节点 id）
   * @param newName - 新显示名，同时作为 `.md` / `.yaml` 的文件名（不含扩展名）
   * @returns 结果；失败时 `{ ok:false, reason, detail? }`
   */
  renameChapter(id: string, newName: string): ChapterRenameResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const scan = this.scan()
    if (!scan) return { ok: false, reason: 'no-project' }

    const chapter = findChapterLeaf(scan.chapters, id)
    if (!chapter) return { ok: false, reason: 'not-found' }

    const name = normalizeChapterName(newName)
    if (!name) return { ok: false, reason: 'invalid-name' }

    if (name === chapter.name) {
      return {
        ok: true,
        chapter: { name, id: chapter.id, file: chapter.file, metaFile: chapter.metaFile }
      }
    }

    const dir = path.dirname(chapter.file)
    const file = path.join(dir, `${name}.md`)
    const metaFile = path.join(dir, `${name}.yaml`)
    if (fs.existsSync(file) || fs.existsSync(metaFile)) {
      return { ok: false, reason: 'name-taken' }
    }

    let updatedYaml: string
    try {
      const text = fs.readFileSync(chapter.metaFile, 'utf8')
      const parsed = parseYaml(text, chapter.metaFile)
      if (
        !parsed.ok ||
        typeof parsed.value !== 'object' ||
        parsed.value === null ||
        Array.isArray(parsed.value)
      ) {
        return {
          ok: false,
          reason: 'write-failed',
          detail: parsed.ok ? '章节元数据不是「键: 值」映射' : parsed.error.message
        }
      }
      // 保留 id / sort 等键，只改显示的 name
      updatedYaml = stringifyYaml({ ...(parsed.value as Record<string, unknown>), name })
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }

    let movedBody = false
    let movedMeta = false
    try {
      fs.renameSync(chapter.file, file)
      movedBody = true
      fs.renameSync(chapter.metaFile, metaFile)
      movedMeta = true
      fs.writeFileSync(metaFile, updatedYaml, 'utf8')
    } catch (error) {
      // 尽量改回原名，不留半改状态
      try {
        if (movedMeta) fs.renameSync(metaFile, chapter.metaFile)
        if (movedBody) fs.renameSync(file, chapter.file)
      } catch {
        // 回滚失败：至少把原始错误交给调用方
      }
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }

    return { ok: true, chapter: { name, id: chapter.id, file, metaFile } }
  }

  /**
   * 删除一章：删掉正文 `.md` 与同名 `.yaml`。
   *
   * 不删目录；没有打开项目、找不到章节或删盘失败都返回 `{ ok:false, reason }`，不抛错。
   *
   * @param id - 章节 id
   * @returns 结果；成功时带被删章节的 id / 名字 / 两个文件路径
   */
  deleteChapter(id: string): ChapterDeleteResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const scan = this.scan()
    if (!scan) return { ok: false, reason: 'no-project' }

    const chapter = findChapterLeaf(scan.chapters, id)
    if (!chapter) return { ok: false, reason: 'not-found' }

    try {
      fs.rmSync(chapter.file, { force: true })
      fs.rmSync(chapter.metaFile, { force: true })
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }

    return {
      ok: true,
      deleted: {
        id: chapter.id,
        name: chapter.name,
        file: chapter.file,
        metaFile: chapter.metaFile
      }
    }
  }

  /**
   * 新建一个图鉴本：在 `compendium/` 下建目录并写 `compendium.yaml`（ADR 0033）。
   *
   * 名字去首尾空白并用作目录名；同名目录已存在时返回 `name-taken`。字段必须包含名为
   * `id`、类型为 `str` 的字段（范围规则见 `validateCompendiumFields`）。写盘失败时清掉
   * 刚建的目录；不抛错。
   *
   * @param name - 图鉴本显示名（也作为目录名）
   * @param fields - 字段定义列表（默认字段类型由调用方给出）
   * @returns 新建的图鉴本；失败返回 `{ ok:false, reason, detail? }`
   */
  createCompendium(name: string, fields: readonly CompendiumField[]): CompendiumWriteResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const bookName = normalizeCompendiumName(name)
    if (!bookName) {
      return { ok: false, reason: 'invalid-name', detail: '名字为空或包含非法文件名字符' }
    }
    const tidy = tidyCompendiumFields(fields)
    if (!tidy.ok) return { ok: false, reason: 'invalid-fields', detail: tidy.detail }

    const { record, config } = this.#current
    const dir = path.join(path.resolve(record.path, config.compendium), bookName)
    if (fs.existsSync(dir)) {
      return { ok: false, reason: 'name-taken', detail: `图鉴本 ${bookName} 已存在` }
    }

    let created = false
    try {
      fs.mkdirSync(dir, { recursive: true })
      created = true
      fs.writeFileSync(
        path.join(dir, 'compendium.yaml'),
        stringifyYaml({ name: bookName, field: tidy.fields }),
        'utf8'
      )
    } catch (error) {
      if (created) {
        try {
          fs.rmSync(dir, { recursive: true, force: true })
        } catch {
          // 清理失败也没别的办法，报原始错误
        }
      }
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }

    return { ok: true, compendium: { name: bookName, dir, fields: tidy.fields } }
  }

  /**
   * 更新图鉴本的字段表（名字与目录不变）。
   *
   * 只校验并写 `compendium.yaml`；已有条目里不再匹配的旧值不会被迁移，下一次 `scan()`
   * 会把它们当作扫描错误报出来（文件内容不丢）。
   *
   * @param dir - 图鉴本目录绝对路径
   * @param fields - 新的字段定义列表
   * @returns 更新后的图鉴本信息；失败返回原因
   */
  updateCompendiumFields(dir: string, fields: readonly CompendiumField[]): CompendiumWriteResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const scan = this.scan()
    if (!scan) return { ok: false, reason: 'no-project' }
    const book = findCompendiumNode(scan.compendiums, dir)
    if (!book) return { ok: false, reason: 'not-found' }

    const tidy = tidyCompendiumFields(fields)
    if (!tidy.ok) return { ok: false, reason: 'invalid-fields', detail: tidy.detail }

    try {
      fs.writeFileSync(
        path.join(book.dir, 'compendium.yaml'),
        stringifyYaml({ name: book.name, field: tidy.fields }),
        'utf8'
      )
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }
    return { ok: true, compendium: { name: book.name, dir: book.dir, fields: tidy.fields } }
  }

  /**
   * 在一个图鉴本里新建条目：写 `<auto>.yaml`（平铺 `id` + 各字段值，ADR 0033）。
   *
   * `id` 必须由用户填写、非空字符串，并在**全部图鉴本**里唯一（和章节 id 不共用表）。
   * 其它字段没填可省略；填了必须满足类型与范围。字段值不做类型转换（数字 / 布尔由调用方给对）。
   *
   * @param dir - 图鉴本目录绝对路径
   * @param values - 字段名 → 标量值（含 id）
   * @returns 新条目；失败返回原因（`id-taken` 带占用的文件）
   */
  createCompendiumEntry(dir: string, values: Record<string, unknown>): CompendiumEntryWriteResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const scan = this.scan()
    if (!scan) return { ok: false, reason: 'no-project' }
    const book = findCompendiumNode(scan.compendiums, dir)
    if (!book) return { ok: false, reason: 'not-found' }
    if (typeof values !== 'object' || values === null || Array.isArray(values)) {
      return { ok: false, reason: 'invalid-entry', detail: '条目必须是字段映射' }
    }

    const validation = validateCompendiumEntry(book.fields, values)
    if (!validation.ok) return { ok: false, reason: 'invalid-entry', detail: validation.detail }
    const id = validation.values.id
    if (typeof id !== 'string') {
      return { ok: false, reason: 'invalid-entry', detail: 'id 必须填写（非空字符串）' }
    }
    const duplicate = allCompendiumNodes(scan.compendiums)
      .flatMap((node) => node.entries)
      .find((entry) => entry.id === id)
    if (duplicate) {
      return { ok: false, reason: 'id-taken', detail: `id ${id} 已被 ${duplicate.file} 使用` }
    }

    const now = this.#deps.now?.() ?? Date.now()
    let file = ''
    for (let attempt = 0; ; attempt += 1) {
      const suffix = attempt === 0 ? '' : `-${attempt}`
      const candidate = path.join(
        book.dir,
        `entry-${now.toString(36)}${(compendiumEntrySequence++).toString(36)}${suffix}.yaml`
      )
      if (!fs.existsSync(candidate)) {
        file = candidate
        break
      }
    }

    try {
      fs.writeFileSync(file, stringifyYaml(validation.values), 'utf8')
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }
    return {
      ok: true,
      entry: {
        file,
        id,
        values: validation.values,
        label: compendiumEntryLabel(book.fields, validation.values)
      }
    }
  }

  /**
   * 更新一个图鉴条目：整份重写它的 `.yaml`，`id` 可以改但仍须全局唯一（不含自己）。
   *
   * @param file - 条目文件绝对路径
   * @param values - 完整的字段映射（含 id）
   * @returns 更新后的条目；失败返回原因
   */
  updateCompendiumEntry(file: string, values: Record<string, unknown>): CompendiumEntryWriteResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const scan = this.scan()
    if (!scan) return { ok: false, reason: 'no-project' }
    const found = findCompendiumEntry(scan.compendiums, file)
    if (!found) return { ok: false, reason: 'not-found' }
    if (typeof values !== 'object' || values === null || Array.isArray(values)) {
      return { ok: false, reason: 'invalid-entry', detail: '条目必须是字段映射' }
    }

    const validation = validateCompendiumEntry(found.book.fields, values)
    if (!validation.ok) return { ok: false, reason: 'invalid-entry', detail: validation.detail }
    const id = validation.values.id
    if (typeof id !== 'string') {
      return { ok: false, reason: 'invalid-entry', detail: 'id 必须填写（非空字符串）' }
    }
    const duplicate = allCompendiumNodes(scan.compendiums)
      .flatMap((node) => node.entries)
      .find((entry) => entry.file !== found.entry.file && entry.id === id)
    if (duplicate) {
      return { ok: false, reason: 'id-taken', detail: `id ${id} 已被 ${duplicate.file} 使用` }
    }

    try {
      fs.writeFileSync(found.entry.file, stringifyYaml(validation.values), 'utf8')
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }
    return {
      ok: true,
      entry: {
        file: found.entry.file,
        id,
        values: validation.values,
        label: compendiumEntryLabel(found.book.fields, validation.values)
      }
    }
  }

  /**
   * 删除一个图鉴条目（只删条目的 `.yaml`，不动图鉴本与其它条目）。
   *
   * @param file - 条目文件绝对路径
   * @returns 被删条目的文件与 id；失败返回原因
   */
  deleteCompendiumEntry(file: string): CompendiumEntryDeleteResult {
    if (!this.#current) return { ok: false, reason: 'no-project' }
    const scan = this.scan()
    if (!scan) return { ok: false, reason: 'no-project' }
    const found = findCompendiumEntry(scan.compendiums, file)
    if (!found) return { ok: false, reason: 'not-found' }

    try {
      fs.rmSync(found.entry.file, { force: true })
    } catch (error) {
      return {
        ok: false,
        reason: 'write-failed',
        detail: error instanceof Error ? error.message : String(error)
      }
    }
    return { ok: true, deleted: { file: found.entry.file, id: found.entry.id } }
  }

  /**
   * 关闭当前项目。
   *
   * 只清"当前"，最近列表保留。没有打开的项目时什么都不做（也不发事件）。
   */
  close(): void {
    if (!this.#current) return
    this.#current = null
    this.#store.save({ ...this.#store.load(), current: null })
    this.#deps.emit?.('project/closed', null)
  }

  /**
   * 新建项目的默认配置（`project init` 用）。
   *
   * @returns 一份默认配置的副本
   */
  static defaultConfig(): ProjectConfig {
    return { ...DEFAULT_PROJECT_CONFIG }
  }
}
