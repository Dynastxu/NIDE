import fs from 'node:fs'
import path from 'node:path'
import { projectNameFromPath } from '@nide/core/domain/project.ts'
import { parseYaml, stringifyYaml } from '@nide/yaml'
import { DEFAULT_PROJECT_CONFIG, parseProjectConfig, type ProjectConfig } from './domain/config.ts'
import { RecentProjectsStore, type ProjectRecord } from './domain/store.ts'
import { scanProject, type ProjectScan } from './domain/structure.ts'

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
