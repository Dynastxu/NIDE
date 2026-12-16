#!/usr/bin/env node
/**
 * 包边界门禁（DESIGN.md §3 / AGENTS.md 的可执行版本）。
 *
 * 检查五件事：
 * 1. 跨包 import 只能用包名，相对路径只能指向包内；
 * 2. 用到的包必须写进自己的 package.json；
 * 3. `core` 自包含：不 import 任何包，不碰 `node:` / `electron` / DOM；
 * 4. 全仓禁止 `@deepseek-ai/cordis-plugin-*`（ADR 0013 的依赖面收口）；
 * 5. 只有 bootstrap（`apps/desktop/src/host`）可以 `new Context()`。
 *
 * 不依赖 TypeScript：解析是"注释剥离 + 语句级正则"，干净检出即可运行。
 */
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE_EXT = new Set(['.ts', '.tsx', '.mts'])
const SKIP_DIRS = new Set([
  'node_modules',
  'out',
  'dist',
  'coverage',
  '.git',
  '.nide-dev',
  '.nide-dist',
  '.tmp',
  '.agents',
  '.codegraph',
  '.pnpm-store'
])
const CORDIS_PLUGIN = /^@deepseek-ai\/cordis-plugin-/
const NEW_CONTEXT = /\bnew\s+Context\s*\(/

interface Pkg {
  name: string
  dir: string
  deps: Set<string>
}

interface Violation {
  file: string
  line: number
  message: string
}

/** 递归收集所有 `package.json`，返回"最近的祖先包"索引。 */
async function readPackages(): Promise<Map<string, Pkg>> {
  const pkgs = new Map<string, Pkg>()
  const walk = async (dir: string): Promise<void> => {
    let entries
    try {
      entries = await readdir(path.join(ROOT, dir), { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
      const child = path.join(dir, entry.name)
      const manifest = path.join(ROOT, child, 'package.json')
      try {
        const raw = JSON.parse(await readFile(manifest, 'utf8')) as {
          name?: string
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
        }
        if (raw.name) {
          pkgs.set(child.split(path.sep).join('/'), {
            name: raw.name,
            dir: child.split(path.sep).join('/'),
            deps: new Set([
              ...Object.keys(raw.dependencies ?? {}),
              ...Object.keys(raw.devDependencies ?? {})
            ])
          })
        }
      } catch {
        // 不是包
      }
      await walk(child)
    }
  }
  await walk('packages')
  await walk('vendor')
  await walk('apps')
  return pkgs
}

/** 文件属于哪个包：最近的祖先 `package.json`。 */
function ownerOf(file: string, pkgs: Map<string, Pkg>): Pkg | undefined {
  let best: Pkg | undefined
  for (const pkg of pkgs.values()) {
    if (file === pkg.dir || file.startsWith(`${pkg.dir}/`)) {
      if (!best || pkg.dir.length > best.dir.length) best = pkg
    }
  }
  return best
}

/** `@nide/core/contracts/window` → `@nide/core` */
function packageOf(spec: string, pkgs: Map<string, Pkg>): string | undefined {
  let best: string | undefined
  for (const pkg of pkgs.values()) {
    if (spec === pkg.name || spec.startsWith(`${pkg.name}/`)) {
      if (!best || pkg.name.length > best.length) best = pkg.name
    }
  }
  return best
}

/** 剥离注释但保留换行，行号才对得上。 */
function stripComments(source: string): string {
  let out = ''
  let i = 0
  while (i < source.length) {
    const two = source.slice(i, i + 2)
    if (two === '//') {
      while (i < source.length && source[i] !== '\n') i++
      continue
    }
    if (two === '/*') {
      i += 2
      while (i < source.length && source.slice(i, i + 2) !== '*/') {
        if (source[i] === '\n') out += '\n'
        i++
      }
      i += 2
      continue
    }
    out += source[i]
    i++
  }
  return out
}

interface Spec {
  spec: string
  line: number
  typeOnly: boolean
}

/** 抽出所有静态 / 动态 import 与 export from。 */
function parseImports(source: string): Spec[] {
  const cleaned = stripComments(source)
  const lineAt = (index: number): number => cleaned.slice(0, index).split('\n').length
  const found: Spec[] = []

  for (const match of cleaned.matchAll(
    /(?:^|\n)[ \t]*(import|export)([^;]{0,2000}?)\bfrom[ \t]*\r?\n?[ \t]*(['"])([^'"\n]+)\3/g
  )) {
    found.push({
      spec: match[4] as string,
      line: lineAt(match.index ?? 0),
      typeOnly: /^[ \t]+type\b/.test(match[2] as string)
    })
  }
  for (const match of cleaned.matchAll(/(?:^|\n)[ \t]*import[ \t]*(['"])([^'"\n]+)\1/g)) {
    found.push({ spec: match[2] as string, line: lineAt(match.index ?? 0), typeOnly: false })
  }
  for (const match of cleaned.matchAll(/\bimport\(\s*(['"])([^'"\n]+)\1\s*\)/g)) {
    found.push({ spec: match[2] as string, line: lineAt(match.index ?? 0), typeOnly: false })
  }
  return found
}

async function walkFiles(dir: string, files: string[] = []): Promise<string[]> {
  let entries
  try {
    entries = await readdir(path.join(ROOT, dir), { withFileTypes: true })
  } catch {
    return files
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
    const rel = path.join(dir, entry.name).split(path.sep).join('/')
    if (entry.isDirectory()) await walkFiles(rel, files)
    else if (SOURCE_EXT.has(path.extname(entry.name))) files.push(rel)
  }
  return files
}

async function main(): Promise<void> {
  const pkgs = await readPackages()
  const files = [...(await walkFiles('packages')), ...(await walkFiles('apps'))]
  const violations: Violation[] = []

  for (const file of files) {
    const owner = ownerOf(file, pkgs)
    if (!owner) continue
    const source = await readFile(path.join(ROOT, file), 'utf8')

    if (NEW_CONTEXT.test(stripComments(source)) && !file.startsWith('apps/desktop/src/host/')) {
      violations.push({
        file,
        line: 1,
        message: '`new Context()` 只允许出现在 apps/desktop/src/host（ADR 0013）'
      })
    }

    for (const { spec, line, typeOnly } of parseImports(source)) {
      if (CORDIS_PLUGIN.test(spec)) {
        violations.push({ file, line, message: `禁止 import '${spec}'（ADR 0013）` })
        continue
      }

      if (owner.name === '@nide/core') {
        // 测试文件允许引框架（vitest / react 等）；被测源码仍必须自包含
        const inTest = file.includes('/test/')
        if (!inTest && (spec.startsWith('node:') || spec === 'electron' || !spec.startsWith('.'))) {
          violations.push({ file, line, message: `core 只能自包含：'${spec}'` })
        }
        continue
      }

      if (spec.startsWith('.')) {
        const target = path.posix.normalize(
          path.posix.join(path.posix.dirname(file), spec.replace(/[?#].*$/, ''))
        )
        const targetOwner = ownerOf(target, pkgs)
        if (targetOwner && targetOwner.name !== owner.name) {
          violations.push({
            file,
            line,
            message: `跨包相对导入 '${spec}'（改成 ${targetOwner.name}）`
          })
        }
        continue
      }

      const name = packageOf(spec, pkgs)
      if (!name) {
        if (spec.startsWith('@nide/'))
          violations.push({ file, line, message: `未知的包 '${spec}'` })
        continue
      }
      if (name === owner.name) continue
      if (!typeOnly && !owner.deps.has(name)) {
        violations.push({
          file,
          line,
          message: `${owner.name} 没有在 package.json 声明依赖 ${name}`
        })
      }
    }
  }

  console.log('包边界门禁\n')
  if (violations.length > 0) {
    console.log(`✗ ${violations.length} 个问题\n`)
    for (const item of violations) console.log(`  ${item.file}:${item.line}  ${item.message}`)
    console.log('')
    process.exitCode = 1
    return
  }
  console.log(`✓ 无违规（${pkgs.size} 个包 / ${files.length} 个文件）`)
}

void main()
