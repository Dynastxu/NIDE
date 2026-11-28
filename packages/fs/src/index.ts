import fs from 'node:fs'
import path from 'node:path'

/**
 * 文件读写的最小集合。
 *
 * 只做四件事：读 JSON、原子写 JSON、建目录、追加一行。不做 glob / watch /
 * 路径拼接（用 `node:path`）/ 业务格式解析——那些属于各自的能力包。
 */

/**
 * 读一个 JSON 文件。
 *
 * **不抛错**：文件不存在、内容坏掉、权限不足，都返回 `fallback`。
 * 这是有意的——`projects.json` 坏了不该让应用起不来，最多回到空列表。
 *
 * @param file - 文件绝对路径
 * @param fallback - 读不出来时的返回值
 * @param onError - 读失败时的回调（用来写日志；不给就静默）
 * @returns 解析结果或 `fallback`
 */
export function readJson<T>(
  file: string,
  fallback: T,
  onError?: (error: unknown, file: string) => void
): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch (error) {
    onError?.(error, file)
    return fallback
  }
}

/**
 * 原子地写一个 JSON 文件。
 *
 * 先写同目录的临时文件，再 `rename` 覆盖目标：进程在中途被杀，目标文件要么是旧的完整
 * 内容，要么是新的完整内容，不会是"写了一半"。
 *
 * @param file - 目标文件绝对路径（父目录不存在会创建）
 * @param value - 要序列化的值（`JSON.stringify` 语义；`undefined` 会写成 `null`）
 * @throws {Error} 磁盘满、权限不足等 IO 错误（调用方决定是否致命）
 */
export function writeJsonAtomic(file: string, value: unknown): void {
  ensureDir(path.dirname(file))

  const temporary = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    replaceFile(temporary, file)
  } catch (error) {
    fs.rmSync(temporary, { force: true })
    throw error
  }
}

/**
 * 把临时文件换到目标位置。
 *
 * Windows 上 `rename` 覆盖已存在的文件可能失败（EPERM / EEXIST），所以失败时先删目标再重试。
 * 这个窗口里目标文件会短暂不存在——比"写坏"好，且只发生在覆盖写。
 *
 * @param temporary - 临时文件
 * @param target - 目标文件
 */
function replaceFile(temporary: string, target: string): void {
  try {
    fs.renameSync(temporary, target)
  } catch {
    fs.rmSync(target, { force: true })
    fs.renameSync(temporary, target)
  }
}

/**
 * 递归建目录。
 *
 * @param dir - 目录绝对路径（已存在时什么都不做）
 * @throws {Error} 路径上有同名文件、或权限不足
 */
export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true })
}

/**
 * 往文件末尾追加一行。
 *
 * 父目录不存在会创建；行尾统一补一个 `\n`（已经带了就不重复加）。
 *
 * @param file - 目标文件
 * @param line - 一行文本（不要带换行）
 * @throws {Error} IO 错误
 */
export function appendLine(file: string, line: string): void {
  ensureDir(path.dirname(file))
  fs.appendFileSync(file, line.endsWith('\n') ? line : `${line}\n`, 'utf8')
}

/**
 * 删一个文件（不存在时静默）。
 *
 * @param file - 目标文件
 * @throws {Error} 权限不足等 IO 错误
 */
export function removeFile(file: string): void {
  fs.rmSync(file, { force: true })
}

/**
 * 判断路径是否存在。
 *
 * @param target - 文件或目录
 * @returns 存在时为 `true`
 */
export function exists(target: string): boolean {
  return fs.existsSync(target)
}
