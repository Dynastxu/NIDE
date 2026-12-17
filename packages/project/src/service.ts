import fs from 'node:fs'
import path from 'node:path'
import { projectNameFromPath } from '@nide/core/domain/project.ts'
import { parseYaml, stringifyYaml } from '@nide/yaml'
import { DEFAULT_PROJECT_CONFIG, parseProjectConfig, type ProjectConfig } from './domain/config.ts'
import { RecentProjectsStore, type ProjectRecord } from './domain/store.ts'
import {
  scanProject,
  type ChapterLeaf,
  type ChapterNode,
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
