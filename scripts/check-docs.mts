#!/usr/bin/env node
/**
 * 文档门禁（ADR 0004）：让"每个包都有说明"变成 CI 能检查的事。
 *
 * 规则：
 * - 每个包都要有 `README.md`、非空 `description`，且名字出现在 `docs/PACKAGES.md` 里；
 * - 纯数据变体包（`nide.i18n` / `nide.theme` / `nide.metrics`）可省 `AGENTS.md`，
 *   其余包必须有 `AGENTS.md`。
 */
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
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

interface Manifest {
  name?: string
  description?: string
  nide?: Record<string, unknown>
}

interface Issue {
  where: string
  message: string
}

/** 递归找出所有包目录。 */
async function findPackages(dir: string, found: string[] = []): Promise<string[]> {
  let entries
  try {
    entries = await readdir(path.join(ROOT, dir), { withFileTypes: true })
  } catch {
    return found
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
    const rel = path.join(dir, entry.name).split(path.sep).join('/')
    const manifest = path.join(ROOT, rel, 'package.json')
    try {
      await readFile(manifest)
      found.push(rel)
    } catch {
      // 组目录（架子）不是包
    }
    await findPackages(rel, found)
  }
  return found
}

/** 纯数据变体：只有词条 / token，没有代码。 */
function isDataVariant(manifest: Manifest): boolean {
  const nide = manifest.nide ?? {}
  return Boolean(nide.i18n ?? nide.theme ?? nide.metrics)
}

async function exists(file: string): Promise<boolean> {
  try {
    await readFile(file)
    return true
  } catch {
    return false
  }
}

async function main(): Promise<void> {
  const dirs = [...(await findPackages('packages')), ...(await findPackages('apps'))]
  const index = await readFile(path.join(ROOT, 'docs', 'PACKAGES.md'), 'utf8').catch(() => '')
  const issues: Issue[] = []

  for (const dir of dirs) {
    const manifest = JSON.parse(
      await readFile(path.join(ROOT, dir, 'package.json'), 'utf8')
    ) as Manifest

    if (!manifest.description || manifest.description.trim().length < 4) {
      issues.push({ where: dir, message: 'package.json 缺 description' })
    }
    if (!(await exists(path.join(ROOT, dir, 'README.md')))) {
      issues.push({ where: dir, message: '缺 README.md' })
    }
    if (!isDataVariant(manifest) && !(await exists(path.join(ROOT, dir, 'AGENTS.md')))) {
      issues.push({ where: dir, message: '缺 AGENTS.md（纯数据变体包可省）' })
    }
    // 在 PACKAGES.md 里按"短名"或"目录路径"查找（表里写 `core` / `apps/desktop` / `i18n-zh-cn`）
    if (manifest.name && index) {
      const short = manifest.name.replace(/^@[^/]+\//, '')
      const mentions = index.includes(`\`${short}\``) || index.includes(`\`${dir}\``)
      if (!mentions) {
        issues.push({
          where: dir,
          message: `docs/PACKAGES.md 里没有 \`${short}\`（一行：职责 / 提供什么 / 删了会怎样）`
        })
      }
    }
  }

  console.log('文档门禁\n')
  if (issues.length > 0) {
    console.log(`✗ ${issues.length} 个问题\n`)
    for (const issue of issues) console.log(`  ${issue.where}  ${issue.message}`)
    console.log('')
    process.exitCode = 1
    return
  }
  console.log(`✓ ${dirs.length} 个包，文档齐全`)
}

void main()
