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
  ['windows-launcher', 'windows-launcher'],
  ['window-error', 'window-error'],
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
  }))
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
    // 第二个插件只在 dev server 生效：Option + 右键打开组件源码（生产构建不会注入）
    plugins: [react(), tailwindcss(), reactClickToComponent()],
    build: {
      outDir: fromRoot('out/renderer'),
      rollupOptions: { input: fromRoot('apps/desktop/src/renderer/index.html') }
    }
  }
})
