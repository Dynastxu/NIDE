/**
 * 项目领域的纯规则。
 *
 * 这些函数**两个进程都要算**：host 用它写日志、拼路径；渲染进程用它显示标题与项目列表。
 * 所以它们不能碰 `fs` —— 需要读盘的部分属于 `project` 能力的 host 半。
 */

/**
 * 从项目根的绝对路径取出用于显示的项目名。
 *
 * 四个容易写错的边界（测试里各有一条）：
 * - Windows 反斜杠：`D:\Novel\My Story` → `My Story`
 * - 末尾斜杠：`/home/me/novel/` → `novel`
 * - 只有分隔符：`/` 原样返回 —— 没有"名字"可取时不要返回空字符串
 * - 盘符根：`D:\` → `D:`（盘符本身就是它的名字，别再拼回斜杠）
 *
 * @param raw - 项目根的绝对路径（Windows 或 POSIX 风格）
 * @returns 项目名，永不为空字符串
 */
export function projectNameFromPath(raw: string): string {
  const trimmed = raw.replace(/[\\/]+$/, '')
  if (trimmed.length === 0) return raw
  const parts = trimmed.split(/[\\/]/)
  return parts[parts.length - 1] ?? trimmed
}

/** 项目列表里的一条记录（"打开过的项目"）。 */
export interface ProjectListItem {
  /** 项目根的绝对路径，同时是列表里的唯一键 */
  path: string
  /** 最近一次打开的时间（Unix 毫秒） */
  openedAt: number
}
