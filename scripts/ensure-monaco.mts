#!/usr/bin/env node
/**
 * 确保 `vendor/monaco/esm` 存在。
 *
 * `vendor/monaco` 是上游 monaco-editor 的 git subtree（源码），`esm/` 是从这棵源码树用上游
 * 构建脚本生成的本地构建产物，**不进 git**（见 vendor/README.md、ADR 0030）。这个脚本：
 * - `esm/` 存在且版本戳与 vendor/monaco/package.json 一致 → 跳过；
 * - 不存在或上游版本变了 → 在 `vendor/monaco` 里跑 `npm ci --ignore-scripts`、
 *   `npm run build-lsp`、`npm run build-monaco-editor`，再把 `out/monaco-editor/esm` 拷到 `esm/`。
 *
 * 由根 `postinstall` 自动调用，也可以手动 `pnpm ensure:monaco`。需要网络（npm registry）在
 * 首次安装/升级时取上游构建依赖。
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MONACO = path.join(ROOT, 'vendor', 'monaco')
const ESM = path.join(MONACO, 'esm')
const ENTRY = path.join(ESM, 'vs', 'editor', 'editor.api.js')
const STAMP = path.join(ESM, '.nide-build.json')

/** 记录 esm/ 是按哪一版上游源码构建的（有了它才能在升级后自动重建）。 */
interface BuildStamp {
  /** monaco-editor 的 version */
  version: string
  /** vscodeRef（上游源码 pin） */
  vscodeRef: string
  /** monacoCommitId */
  monacoCommitId: string
}

/** 读 vendor/monaco/package.json 里的版本标识（上游 manifest 本地只改了 name）。 */
function expectedStamp(): BuildStamp {
  const manifest = JSON.parse(readFileSync(path.join(MONACO, 'package.json'), 'utf8')) as Partial<{
    version: string
    vscodeRef: string
    monacoCommitId: string
  }>
  return {
    version: manifest.version ?? '',
    vscodeRef: manifest.vscodeRef ?? '',
    monacoCommitId: manifest.monacoCommitId ?? ''
  }
}

/** 写版本戳（放在被忽略的 esm/ 里，不需要提交）。 */
function writeStamp(stamp: BuildStamp): void {
  mkdirSync(ESM, { recursive: true })
  writeFileSync(
    STAMP,
    `${JSON.stringify({ ...stamp, builtAt: new Date().toISOString() }, null, 2)}\n`,
    'utf8'
  )
}

/** 读已有版本戳；没有或损坏时返回 null。 */
function readStamp(): Partial<BuildStamp> | null {
  try {
    return JSON.parse(readFileSync(STAMP, 'utf8')) as Partial<BuildStamp>
  } catch {
    return null
  }
}

/** 版本戳是否完全匹配当前源码。 */
function matches(stamp: Partial<BuildStamp> | null, expected: BuildStamp): boolean {
  return (
    stamp !== null &&
    stamp.version === expected.version &&
    stamp.vscodeRef === expected.vscodeRef &&
    stamp.monacoCommitId === expected.monacoCommitId
  )
}

/** 执行一条构建命令（失败直接退出并说明是哪一步）。 */
function run(command: string, args: string[], cwd: string): void {
  console.log(`[ensure-monaco] ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    // Windows 上 npm 是 npm.cmd，需要经 shell 启动
    shell: process.platform === 'win32'
  })
  if (result.status !== 0) {
    console.error(
      `[ensure-monaco] 失败：${command} ${args.join(' ')}（exit ${String(result.status)}）`
    )
    process.exit(result.status ?? 1)
  }
}

const expected = expectedStamp()
const stamp = readStamp()
const built = existsSync(ENTRY)

if (built && matches(stamp, expected)) {
  console.log(`[ensure-monaco] vendor/monaco/esm 已是最新（${expected.version}），跳过`)
  process.exit(0)
}

if (built && stamp === null) {
  // 第一次接入本脚本时磁盘上可能已有构建好的 esm/（来自旧工作区），先登记，避免无谓重建
  writeStamp(expected)
  console.log(
    `[ensure-monaco] 检测到已有 vendor/monaco/esm（${expected.version}），已登记版本，跳过`
  )
  process.exit(0)
}

console.log(`[ensure-monaco] 从 vendor/monaco 源码构建 esm（${expected.version}，首次约需几分钟）…`)
run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], MONACO)
run('npm', ['run', 'build-lsp'], MONACO)
run('npm', ['run', 'build-monaco-editor'], MONACO)

const builtOut = path.join(MONACO, 'out', 'monaco-editor', 'esm')
if (!existsSync(path.join(builtOut, 'vs', 'editor', 'editor.api.js'))) {
  console.error('[ensure-monaco] 构建结束但没有找到 out/monaco-editor/esm/vs/editor/editor.api.js')
  process.exit(1)
}

rmSync(ESM, { recursive: true, force: true })
cpSync(builtOut, ESM, { recursive: true })
writeStamp(expected)
console.log(`[ensure-monaco] 完成：vendor/monaco/esm（${expected.version}）`)
