import { readJson, writeJsonAtomic } from '@nide/fs'
import { projectNameFromPath } from '@nide/core/domain/project.ts'

/**
 * 「打开过的项目」的持久化（`<userData>/projects.json`，ADR 0022）。
 *
 * 只做一件事：最近列表 + 当前项目。损坏的文件按空列表处理（`readJson` 的语义），
 * 不让应用起不来。
 */

/** 一条最近项目记录。 */
export interface ProjectRecord {
  /** 项目根绝对路径 */
  path: string
  /** 显示名（由路径推导） */
  name: string
  /** 最后一次打开的时间戳（毫秒） */
  openedAt: number
}

/** `projects.json` 的内容。 */
export interface ProjectStoreData {
  /** 最近打开的项目，最新的在前 */
  projects: ProjectRecord[]
  /** 当前项目路径；没有打开时为 `null` */
  current: string | null
}

/** 最近列表的上限。 */
export const MAX_RECENT_PROJECTS = 20

/** 空存储。 */
export function emptyStore(): ProjectStoreData {
  return { projects: [], current: null }
}

/**
 * 把任意 JSON 值收成 `ProjectStoreData`。
 *
 * 容错策略：形状不对的条目直接丢，而不是拒绝整个文件 —— 一条坏记录不该清空最近列表。
 *
 * @param value - `JSON.parse` 的结果
 * @returns 规整后的存储
 */
export function parseStoreData(value: unknown): ProjectStoreData {
  if (typeof value !== 'object' || value === null) return emptyStore()
  const source = value as { projects?: unknown; current?: unknown }

  const projects: ProjectRecord[] = []
  if (Array.isArray(source.projects)) {
    for (const item of source.projects) {
      if (typeof item !== 'object' || item === null) continue
      const record = item as Partial<ProjectRecord>
      if (typeof record.path !== 'string' || record.path === '') continue
      projects.push({
        path: record.path,
        name: typeof record.name === 'string' ? record.name : projectNameFromPath(record.path),
        openedAt: typeof record.openedAt === 'number' ? record.openedAt : 0
      })
    }
  }

  const current =
    typeof source.current === 'string' && source.current !== '' ? source.current : null
  return { projects: dedupe(projects).slice(0, MAX_RECENT_PROJECTS), current }
}

/**
 * 按路径去重（大小写敏感性跟随平台），保留第一次出现的那条。
 *
 * @param projects - 记录列表
 * @returns 去重后的列表
 */
function dedupe(projects: readonly ProjectRecord[]): ProjectRecord[] {
  const seen = new Set<string>()
  const result: ProjectRecord[] = []
  for (const record of projects) {
    const key = pathKey(record.path)
    if (seen.has(key)) continue
    seen.add(key)
    result.push(record)
  }
  return result
}

/**
 * 路径的比较键：Windows 上不区分大小写。
 *
 * @param value - 绝对路径
 * @returns 比较用字符串
 */
export function pathKey(value: string): string {
  return process.platform === 'win32' ? value.toLowerCase() : value
}

/**
 * 最近项目存储。
 */
export class RecentProjectsStore {
  readonly #file: string

  /**
   * @param file - `projects.json` 的绝对路径
   */
  constructor(file: string) {
    this.#file = file
  }

  /**
   * 读存储。
   *
   * @returns 存储内容；文件不存在或损坏时是空存储
   */
  load(): ProjectStoreData {
    return parseStoreData(readJson<unknown>(this.#file, null))
  }

  /**
   * 写存储（原子写）。
   *
   * @param data - 存储内容
   * @throws {Error} IO 错误
   */
  save(data: ProjectStoreData): void {
    writeJsonAtomic(this.#file, data)
  }

  /**
   * 把一次打开记进最近列表：置顶、去重、截断到上限。
   *
   * 纯函数（不改入参），方便测试。
   *
   * @param data - 现有存储
   * @param record - 这次打开的项目
   * @returns 新的存储
   */
  static remember(data: ProjectStoreData, record: ProjectRecord): ProjectStoreData {
    const key = pathKey(record.path)
    const rest = data.projects.filter((item) => pathKey(item.path) !== key)
    return {
      projects: [record, ...rest].slice(0, MAX_RECENT_PROJECTS),
      current: record.path
    }
  }
}
