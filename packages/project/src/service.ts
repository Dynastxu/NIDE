import fs from 'node:fs'
import path from 'node:path'
import { projectNameFromPath } from '@nide/core/domain/project.ts'
import { parseYaml } from '@nide/yaml'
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
