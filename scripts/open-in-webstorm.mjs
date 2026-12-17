#!/usr/bin/env node
/**
 * react-devtools-plus 的 `launchEditor` 适配器：把插件固定的 VS Code 风格调用
 * `-g "<file>:<line>:<column>"` 转成 WebStorm CLI 的 `--line <line> --column <column> <file>`。
 *
 * 为什么需要：插件 0.10.2 对所有编辑器都拼 `${editorCmd} -g "${editorPath}"`，
 * 而 WebStorm 只认 `--line` / `--column`（直接配 `launchEditor: 'webstorm'` 打不开文件）。
 *
 * 用法：`node scripts/open-in-webstorm.mjs -g "C:\\path\\file.tsx:76:4"`
 * 可用 `WEBSTORM_PATH` 指定 webstorm64.exe 路径；设 `NIDE_OPEN_EDITOR_DRY_RUN=1` 只打印命令。
 */
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

/**
 * 把 `path:line:column` / `path:line` / `path` 拆成文件与位置（Windows 盘符冒号不受影响）。
 *
 * @param {string} raw - 插件传来的目标字符串
 * @returns {{ file: string, line?: number, column?: number }} 解析结果
 */
function parseTarget(raw) {
  const withColumn = raw.match(/^(.*):(\d+):(\d+)$/)
  if (withColumn) {
    return { file: withColumn[1], line: Number(withColumn[2]), column: Number(withColumn[3]) }
  }
  const withLine = raw.match(/^(.*):(\d+)$/)
  if (withLine) {
    return { file: withLine[1], line: Number(withLine[2]) }
  }
  return { file: raw }
}

/**
 * 判断路径是否是存在的文件。
 *
 * @param {string} filePath - 待检查路径
 * @returns {boolean} 存在且是普通文件时为 true
 */
function isFile(filePath) {
  try {
    return statSync(filePath).isFile()
  } catch {
    return false
  }
}

/**
 * 从 JetBrains Toolbox 生成的 webstorm.cmd 中取出实际 exe 路径。
 *
 * @param {string} cmdPath - webstorm.cmd 路径
 * @returns {string | null} 存在的 webstorm64.exe 路径；解析不到返回 null
 */
function extractExeFromCmd(cmdPath) {
  try {
    const text = readFileSync(cmdPath, 'utf8')
    const match = text.match(/([A-Za-z]:\\[^"\r\n]*?webstorm64\.exe)/i)
    return match && isFile(match[1]) ? match[1] : null
  } catch {
    return null
  }
}

/**
 * 在 PATH 与常见 Toolbox 安装位置中查找 WebStorm CLI。
 *
 * @returns {string | null} WebStorm 可执行文件路径；找不到返回 null
 */
function findWebStorm() {
  const fromEnv = process.env.WEBSTORM_PATH
  if (fromEnv) return fromEnv

  const pathDirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean)
  if (process.platform === 'win32') {
    for (const dir of pathDirs) {
      for (const name of ['webstorm64.exe', 'webstorm.exe']) {
        const candidate = path.join(dir, name)
        if (isFile(candidate)) return candidate
      }
      for (const name of ['webstorm.cmd', 'webstorm.bat']) {
        const candidate = path.join(dir, name)
        if (isFile(candidate)) {
          const exe = extractExeFromCmd(candidate)
          if (exe) return exe
        }
      }
    }
    const localAppData = process.env.LOCALAPPDATA
    if (localAppData) {
      const known = [
        path.join(localAppData, 'Programs', 'WebStorm', 'bin', 'webstorm64.exe'),
        path.join(localAppData, 'JetBrains', 'Toolbox', 'scripts', 'webstorm.cmd')
      ]
      for (const candidate of known) {
        if (!isFile(candidate)) continue
        if (candidate.endsWith('.exe')) return candidate
        const exe = extractExeFromCmd(candidate)
        if (exe) return exe
      }
    }
    return null
  }

  for (const dir of pathDirs) {
    for (const name of ['webstorm', 'wstorm', 'webstorm.sh']) {
      const candidate = path.join(dir, name)
      if (existsSync(candidate) && isFile(candidate)) return candidate
    }
  }
  return null
}

const rawArgs = process.argv.slice(2)
const gIndex = rawArgs.indexOf('-g')
const target = gIndex >= 0 ? rawArgs[gIndex + 1] : rawArgs[rawArgs.length - 1]
if (!target) {
  console.error(
    '[open-in-webstorm] 缺少目标：用法 node scripts/open-in-webstorm.mjs -g "file:line:column"'
  )
  process.exit(1)
}

const { file, line, column } = parseTarget(target)
const cli = findWebStorm()
if (!cli) {
  console.error('[open-in-webstorm] 找不到 WebStorm CLI；可设置 WEBSTORM_PATH 指向 webstorm64.exe')
  process.exit(1)
}

const cliArgs = []
if (line !== undefined) cliArgs.push('--line', String(line))
if (column !== undefined && line !== undefined) cliArgs.push('--column', String(column))
cliArgs.push(file)

if (process.env.NIDE_OPEN_EDITOR_LOG) {
  appendFileSync(
    process.env.NIDE_OPEN_EDITOR_LOG,
    `${JSON.stringify({ raw: target, command: cli, args: cliArgs })}\n`
  )
}

if (process.env.NIDE_OPEN_EDITOR_DRY_RUN === '1') {
  console.log(JSON.stringify({ command: cli, args: cliArgs }))
  process.exit(0)
}

const child = spawn(cli, cliArgs, { stdio: 'ignore', windowsHide: true })
child.on('error', (error) => {
  console.error(`[open-in-webstorm] 启动 WebStorm 失败：${error.message}`)
  process.exit(1)
})
child.on('exit', (code) => {
  process.exit(code ?? 0)
})
