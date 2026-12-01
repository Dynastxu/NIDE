import fs from 'node:fs'
import path from 'node:path'

/**
 * 生成客户端花名册（ADR 0010）：`窗口 id → 界面组件`。
 *
 * 数据来源是各包 `package.json` 的 `nide.client`：
 * ```json
 * "nide": { "client": { "entry": "./src/client/index.ts", "windowTypes": ["window-error"] } }
 * ```
 * 约定：client 入口的**默认导出**是该窗口的界面组件。
 *
 * 生成物：`apps/desktop/src/renderer/src/roster.generated.ts`（提交进仓库）。
 * 运行：`pnpm gen:client-roster`。
 */

const ROOT = process.cwd()
const PACKAGES_DIR = path.join(ROOT, 'packages')
const OUTPUT = path.join(ROOT, 'apps/desktop/src/renderer/src/roster.generated.ts')

/** 一个窗口包的 client 元数据。 */
interface WindowEntry {
  /** 包名，例如 `@nide/window-error` */
  packageName: string
  /** 导入说明符，例如 `@nide/window-error/client` */
  specifier: string
  /** 这个界面挂到哪些窗口 id 上 */
  windowTypes: string[]
}

/**
 * 递归找所有 package.json（跳过 node_modules / 测试 / 源码目录）。
 *
 * @param dir - 起始目录
 * @returns package.json 路径
 */
function findManifests(dir: string): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'test' || entry.name === 'src') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...findManifests(full))
    else if (entry.name === 'package.json') result.push(full)
  }
  return result
}

/**
 * 把 `./src/client/index.ts` 转成子路径 `client`。
 *
 * @param entry - `nide.client.entry`
 * @returns 子路径；不是 `src/<名>/index.ts` 形状时返回 `null`
 */
function subpathOf(entry: string): string | null {
  const match = /^\.\/src\/([^/]+)\/index\.ts$/.exec(entry)
  return match?.[1] ?? null
}

/**
 * 收集窗口包。
 *
 * @returns 按包名排序的条目
 */
function collect(): WindowEntry[] {
  const entries: WindowEntry[] = []
  for (const manifest of findManifests(PACKAGES_DIR)) {
    const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8')) as {
      name?: string
      nide?: { client?: { entry?: string; windowTypes?: string[] } }
    }
    const client = pkg.nide?.client
    if (!pkg.name || !client?.entry || !client.windowTypes?.length) continue

    const subpath = subpathOf(client.entry)
    if (!subpath) {
      throw new Error(
        `${pkg.name}: nide.client.entry 必须是 ./src/<名>/index.ts，收到 ${client.entry}`
      )
    }
    entries.push({
      packageName: pkg.name,
      specifier: `${pkg.name}/${subpath}`,
      windowTypes: client.windowTypes
    })
  }
  return entries.sort((a, b) => a.packageName.localeCompare(b.packageName))
}

/**
 * 包名 → 合法的局部标识符（不含去重后缀）。
 *
 * @param packageName - 例如 `@nide/window-error`
 * @returns 标识符
 */
function identifierOf(packageName: string): string {
  const base = packageName
    .replace(/^@[^/]+\//, '')
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_, next: string | undefined) =>
      next ? next.toUpperCase() : ''
    )
  return `View${base.charAt(0).toUpperCase()}${base.slice(1)}`
}

/**
 * 给每个包分一个不重名的标识符。
 *
 * @param entries - 窗口包
 * @returns 与 entries 一一对应的标识符
 */
function identifiersOf(entries: readonly WindowEntry[]): string[] {
  const used = new Set<string>()
  return entries.map((entry) => {
    const base = identifierOf(entry.packageName)
    let name = base
    let suffix = 2
    while (used.has(name)) name = `${base}${suffix++}`
    used.add(name)
    return name
  })
}

/**
 * 生成文件内容。
 *
 * @param entries - 窗口包
 * @returns 源码
 */
function render(entries: readonly WindowEntry[]): string {
  const identifiers = identifiersOf(entries)

  const imports = entries
    .map((entry, index) => `import ${identifiers[index]} from '${entry.specifier}'`)
    .join('\n')

  const rows = entries
    .flatMap((entry, index) =>
      entry.windowTypes.map((windowType) => `  '${windowType}': ${identifiers[index]}`)
    )
    .join(',\n')

  return `// 生成物，不要手改；运行 \`pnpm gen:client-roster\` 重新生成。
// 数据来源：各包 package.json 的 nide.client（entry / windowTypes）。
import type { WindowView } from './roster.types.ts'
${imports}

export const BUILTIN_WINDOW_VIEWS: Readonly<Record<string, WindowView>> = {
${rows}
}
`
}

const content = render(collect())

// `--stdout` 只打印不落盘：沙箱 / CI 里想先看差异时用
if (process.argv.includes('--stdout')) {
  process.stdout.write(content)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, content, 'utf8')
  console.log(`✓ 已生成 ${path.relative(ROOT, OUTPUT)}`)
}
