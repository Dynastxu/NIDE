import { pickDirectory, useHost, windowControls } from '@nide/sdk'

/** 项目打开 / 新建 RPC 的返回值。 */
export interface ProjectActionResult {
  /** 是否成功 */
  ok: boolean
  /** 失败原因码 */
  reason?: string
  /** 失败细节 */
  detail?: string
}

/** 把未知异常收成 RPC 结果形状。 */
function failure(error: unknown): ProjectActionResult {
  return {
    ok: false,
    reason: 'client-error',
    detail: error instanceof Error ? error.message : String(error)
  }
}

/**
 * 在现有项目根上执行 `project.open` / `project.create`，成功就开一个新的工作台窗口。
 *
 * @param mode - `open` 打开已有目录；`create` 新建项目
 * @param root - 项目根绝对路径
 * @returns RPC 结果（失败不抛，交给调用方展示）
 */
export async function runProjectAction(
  mode: 'create' | 'open',
  root: string
): Promise<ProjectActionResult> {
  try {
    const result = await useHost().invoke<ProjectActionResult>('project', mode, root)
    if (!result?.ok) {
      return {
        ok: false,
        reason: result?.reason ?? 'unknown',
        detail: result?.detail ?? ''
      }
    }
    windowControls().openWindow({ id: 'window-workbench', projectPath: root })
    return result
  } catch (error) {
    return failure(error)
  }
}

/**
 * 弹出目录选择框，然后打开 / 新建项目。
 *
 * @param mode - `open` 或 `create`
 * @returns 用户取消时为 `null`；否则是 RPC 结果
 */
export async function pickAndRunProject(
  mode: 'create' | 'open'
): Promise<ProjectActionResult | null> {
  let dir: string | null = null
  try {
    dir = await pickDirectory()
  } catch (error) {
    return failure(error)
  }
  if (!dir) return null
  return runProjectAction(mode, dir)
}
