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
 */

/** 用到的包：别名与 tsconfig 的 paths 对齐。 */
const PACKAGES = [
  'core',
  'host',
  'log',
  'fs',
  'yaml',
  'project',
  'windows-launcher',
  'window-error',
  'window-welcome',
  'window-settings',
  'ui',
  'sdk'
]

const alias = [
  ...PACKAGES.map((name) => ({
    find: new RegExp(`^@nide/${name}/`),
    replacement: `${resolve('packages', name, 'src')}/`
  })),
  ...PACKAGES.map((name) => ({
    find: `@nide/${name}`,
    replacement: resolve('packages', name, 'src', 'index.ts')
  }))
]

export default defineConfig({
  main: {
    resolve: { alias },
    build: {
      outDir: resolve('out/main'),
      rollupOptions: {
        input: {
          index: resolve('apps/desktop/src/main/index.ts'),
          host: resolve('apps/desktop/src/host/index.ts')
        },
        // Electron 主进程与 host 都用 CJS：根 package.json 是 type:module，
        // .js 会被当成 ESM，而 electron 只提供 CJS 导出
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  preload: {
    resolve: { alias },
    build: {
      outDir: resolve('out/preload'),
      rollupOptions: {
        input: resolve('apps/desktop/src/preload/index.ts'),
        // Electron 的 preload 必须是 CJS；.js 在 type:module 的包里会被当成 ESM
        output: { format: 'cjs', entryFileNames: 'index.cjs' }
      }
    }
  },
  renderer: {
    root: 'apps/desktop/src/renderer',
    resolve: { alias },
    // 第二个插件只在 dev server 生效：Option + 右键打开组件源码（生产构建不会注入）
    plugins: [react(), tailwindcss(), reactClickToComponent()],
    build: {
      outDir: resolve('out/renderer'),
      rollupOptions: { input: resolve('apps/desktop/src/renderer/index.html') }
    }
  }
})
