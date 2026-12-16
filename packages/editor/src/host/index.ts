import fs from 'node:fs'
import path from 'node:path'
import type { Context, Plugin } from 'cordis'
import type { ProjectService } from '@nide/project'

/** `editor.read` 的结果：成功给文本，失败给原因（不抛给界面）。 */
export type EditorReadResult =
  | { ok: true; text: string }
  | {
      ok: false
      reason: 'no-project' | 'invalid-path' | 'outside-project' | 'read-failed'
      detail?: string
    }

/** `editor.write` 的结果。 */
export type EditorWriteResult =
  | { ok: true }
  | {
      ok: false
      reason: 'no-project' | 'invalid-path' | 'outside-project' | 'invalid-input' | 'write-failed'
      detail?: string
    }

/** 把某一项目内的文件解析成绝对路径，并确认没有越出项目根。 */
type ResolvedPath =
  | { ok: true; file: string }
  | { ok: false; reason: 'no-project' | 'invalid-path' | 'outside-project' }

/**
 * 解析要读写的文件。
 *
 * @param project - 项目服务（拿当前项目根）
 * @param requested - 渲染进程给的路径；绝对路径或相对项目根的路径
 * @returns 解析结果；不在当前项目根内一律拒绝
 */
function resolveInProject(project: ProjectService, requested: string): ResolvedPath {
  const record = project.current()
  if (!record) return { ok: false, reason: 'no-project' }
  if (requested.trim() === '') return { ok: false, reason: 'invalid-path' }

  const root = path.resolve(record.path)
  // path.resolve(root, 绝对路径) 返回那个绝对路径；相对路径按项目根解析
  const file = path.resolve(root, requested)
  const relative = path.relative(root, file)

  if (
    relative === '' ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return { ok: false, reason: 'outside-project' }
  }
  return { ok: true, file }
}

/**
 * 读当前项目里的一个文本文件（UTF-8）。
 *
 * @param project - 项目服务
 * @param requested - 文件路径
 * @returns 文本或失败原因；失败不抛错
 */
function readText(project: ProjectService, requested: string): EditorReadResult {
  const resolved = resolveInProject(project, requested)
  if (!resolved.ok) return resolved

  try {
    return { ok: true, text: fs.readFileSync(resolved.file, 'utf8') }
  } catch (error) {
    return {
      ok: false,
      reason: 'read-failed',
      detail: error instanceof Error ? error.message : String(error)
    }
  }
}

/**
 * 写当前项目里的一个文本文件（UTF-8，覆盖写）。
 *
 * @param project - 项目服务
 * @param requested - 文件路径（必须在当前项目根内）
 * @param text - 要写入的文本；不是字符串时返回 `invalid-input`
 * @returns 成功或失败原因；失败不抛错
 */
function writeText(project: ProjectService, requested: string, text: unknown): EditorWriteResult {
  const resolved = resolveInProject(project, requested)
  if (!resolved.ok) return resolved
  if (typeof text !== 'string') {
    return { ok: false, reason: 'invalid-input', detail: 'text 必须是字符串' }
  }

  try {
    fs.writeFileSync(resolved.file, text, 'utf8')
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      reason: 'write-failed',
      detail: error instanceof Error ? error.message : String(error)
    }
  }
}

/**
 * 文本编辑器的宿主半：负责读 / 写当前项目根内的文本文件（ADR 0031）。
 *
 * - 依赖 `host`（RPC 注册表）与 `project`（当前项目根）；
 * - RPC 命名空间 `editor`：`read(path)` → `EditorReadResult`，`write(path, text)` →
 *   `EditorWriteResult`；
 * - 只读写**当前项目根内**的文件；越界、没有项目、读写失败都返回 `{ ok: false }`，不抛错。
 *   不校验文件类型（章节 `.md`、线索 `.yaml` 都是文本）。
 */
export const editorPlugin = {
  name: 'nide:editor',
  inject: ['host', 'project'],

  /**
   * 挂载编辑器宿主能力（注册 `editor` RPC）。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    ctx.host.rpc.register('editor', {
      read: (requested: unknown) =>
        readText(ctx.project, typeof requested === 'string' ? requested : ''),
      write: (requested: unknown, text: unknown) =>
        writeText(ctx.project, typeof requested === 'string' ? requested : '', text)
    })
  }
} satisfies Plugin

export default editorPlugin
