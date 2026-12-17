import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { reactClickToComponent } from 'vite-plugin-react-click-to-component'

/**
 * electron-vite 配置：main / preload / renderer 三个构建目标。
 *
 * host 进程也打在主进程的构建里（第二个入口 `host`）：它由主进程用
 * `utilityProcess.fork` 拉起，需要是能直接跑的 JS，不能是 TS 源码。
 *
 * 所有路径都锚定**本配置文件所在目录**（仓库根），不是 `process.cwd()`：
 * 从别的目录跑 `electron-vite --config <这个文件>` 时，产物也必须落在仓库里。
 */

const ROOT = fileURLToPath(new URL('.', import.meta.url))

/**
 * 拼一个相对仓库根的绝对路径。
 *
 * @param parts - 路径片段
 * @returns 绝对路径
 */
const fromRoot = (...parts: string[]): string => resolve(ROOT, ...parts)

/** 用到的包：别名与 tsconfig 的 paths 对齐。 */
const PACKAGES: ReadonlyArray<readonly [name: string, dir: string]> = [
  ['core', 'core'],
  ['ui-contracts', 'ui-contracts'],
  ['i18n', 'i18n/service'],
  ['i18n-zh-cn', 'i18n/zh-cn'],
  ['i18n-en-us', 'i18n/en-us'],
  ['ui', 'ui'],
  ['sdk', 'sdk'],
  ['log', 'log'],
  ['host', 'host'],
  ['fs', 'fs'],
  ['yaml', 'yaml'],
  ['project', 'project'],
  ['editor', 'editor'],
  ['windows', 'windows'],
  ['welcome', 'welcome'],
  ['settings', 'settings'],
  ['workbench', 'workbench']
]

const alias = [
  ...PACKAGES.map(([name, dir]) => ({
    find: new RegExp(`^@nide/${name}/`),
    replacement: `${fromRoot('packages', dir, 'src')}/`
  })),
  ...PACKAGES.map(([name, dir]) => ({
    find: `@nide/${name}`,
    replacement: fromRoot('packages', dir, 'src', 'index.ts')
  })),
  // vendor/monaco 是 link: 的链接包，不在 renderer 根的依赖解析路径里；显式 alias 到它的
  // ESM 产物（等同它 package.json 的 `./*` → `./esm/vs/*.js` 出口），这样 optimizeDeps
  // 的裸包名 include 也能解析，开发模式才会用预打包的 Monaco 而不是 600+ 个源模块。
  {
    find: /^@nide\/monaco\/([^?]+)(\?.*)?$/,
    replacement: `${fromRoot('vendor', 'monaco', 'esm', 'vs')}/$1.js$2`
  }
]

export default defineConfig({
  main: {
    resolve: { alias },
    build: {
      outDir: fromRoot('out/main'),
      rollupOptions: {
        input: {
          index: fromRoot('apps/desktop/src/main/index.ts'),
          host: fromRoot('apps/desktop/src/host/index.ts')
        },
        // Electron 主进程与 host 都用 CJS：根 package.json 是 type:module，
        // `.js` 会被当成 ESM，而 electron 只提供 CJS 导出
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  preload: {
    resolve: { alias },
    build: {
      outDir: fromRoot('out/preload'),
      rollupOptions: {
        input: fromRoot('apps/desktop/src/preload/index.ts'),
        // Electron 的 preload 必须是 CJS；`.js` 在 type:module 的包里会被当成 ESM
        output: { format: 'cjs', entryFileNames: 'index.cjs' }
      }
    }
  },
  renderer: {
    root: fromRoot('apps/desktop/src/renderer'),
    resolve: { alias },
    // `@nide/monaco` 是 link: 的链接包，Vite 默认不预打包它；不显式 include 的话开发模式
    // 首次打开编辑器会逐个请求 Monaco 的 600+ 个 ESM 源模块（见 ADR 0030）。这里只预打包
    // 编辑器内核和 Markdown 注册，不预打包完整 editor.main（全部语言 + 大 worker）。
    optimizeDeps: {
      include: [
        '@nide/monaco/editor/editor.api',
        '@nide/monaco/languages/definitions/markdown/register'
      ]
    },
    // 第二个插件只在 dev server 生效：Option + 右键打开组件源码（生产构建不会注入）
    plugins: [react(), tailwindcss(), reactClickToComponent()],
    build: {
      outDir: fromRoot('out/renderer'),
      rollupOptions: { input: fromRoot('apps/desktop/src/renderer/index.html') }
    }
  }
})
