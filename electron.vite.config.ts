import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import type { ViteDevServer } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { reactDevToolsPlus } from 'react-devtools-plus/vite'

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

/**
 * react-devtools-plus 0.10.2 的兼容补丁：它在自定义 Vite root（我们的 renderer root 是
 * apps/desktop/src/renderer）下判断 `react-dom/client` 是否存在时只查
 * `<root>/node_modules/react-dom/client.js`，查不到就把该虚拟模块换成
 * `createRoot = undefined` 的假模块 → React 19 下 overlay 根本不挂载，页面底部只剩一个
 * 空 div 加滚动条。这里用 pre 插件在它之前接住 `\0__react-devtools-react-dom-client-fallback__`，
 * 重新导出真正的 react-dom/client。
 */
const reactDevToolsReact19Shim = {
  name: 'nide:react-devtools-react19-client',
  enforce: 'pre' as const,
  load(id: string): string | null {
    if (id !== '\0__react-devtools-react-dom-client-fallback__') return null
    return "export { createRoot, hydrateRoot } from 'react-dom/client'"
  }
}

/**
 * 在 react-devtools-plus 自己的 `/__open-in-editor` 中间件之前接住请求。
 *
 * 插件 0.10.2 的 middleware 用 `editorPath.split(':')` 拆 `file:line:column`，Windows 的
 * `C:\...\main.tsx:76:4` 会被拆成 file = `C`、line = NaN、column = NaN，最后在 WebStorm
 * 里打开一个叫 `NaN` 的文件。这里保留原始 file 参数（行号/列号是末尾两个数字部分），
 * 交给 scripts/open-in-webstorm.mjs 正确解析并调用 WebStorm CLI。
 */
const openInWebStorm = {
  name: 'nide:open-in-webstorm',
  enforce: 'pre' as const,
  configureServer(server: ViteDevServer): void {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (url.pathname !== '/__open-in-editor') {
        next()
        return
      }
      const file = url.searchParams.get('file')
      if (!file) {
        res.statusCode = 400
        res.setHeader('Content-Type', 'text/plain')
        res.end('Missing file parameter')
        return
      }
      const child = spawn(
        process.execPath,
        [fromRoot('scripts', 'open-in-webstorm.mjs'), '-g', file],
        {
          stdio: 'ignore',
          windowsHide: true
        }
      )
      child.once('error', () => {
        res.statusCode = 500
        res.setHeader('Content-Type', 'text/plain')
        res.end('Failed to open editor')
      })
      child.once('exit', (code) => {
        res.statusCode = code === 0 ? 200 : 500
        res.setHeader('Content-Type', 'text/plain')
        res.end(code === 0 ? 'OK' : 'Failed to open editor')
      })
    })
  }
}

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
    // react-devtools-plus 只在 dev server 生效（生产构建不注入）：
    // Alt+Shift+D 开关应用内 React 组件树面板，Alt+Shift+R 切换 overlay 可见性；
    // 同时提供 dev 下点击组件跳源码的能力。替代原来的 vite-plugin-react-click-to-component。
    // 注意 1：它的 react-tracer 用 Babel 7 在根目录解析 preset-react / preset-typescript；
    // pnpm 严格依赖下必须在根 devDependencies 显式装这两个 7.x preset，否则插桩会报
    // Cannot find module（装成 8.x 则会因 allowDeclareFields 被移除而报错）。
    // 注意 2：reactDevToolsReact19Shim 是 0.10.2 的 React 19 / 自定义 root 兼容补丁（见定义处）。
    // 注意 3：关闭内置的 React Scan plugin。0.10.2 会无条件注册 React Scan（autoStart），
    // 其 shadow DOM 工具栏的 Tailwind 指令没有被编译，布局高度会变成 1677 万像素，
    // 把整个窗口撑出横向 / 纵向滚动条（窗口底部出现白色区域）。我们只用组件树面板。
    // 注意 4：插件打开编辑器时固定拼 VS Code 风格的 `-g "file:line:column"`，但 WebStorm
    // 只认 `--line/--column`，所以 launchEditor 指向适配脚本 scripts/open-in-webstorm.mjs。
    plugins: [
      openInWebStorm,
      reactDevToolsReact19Shim,
      reactDevToolsPlus({
        scan: { enabled: false, showToolbar: false },
        launchEditor: `node "${fromRoot('scripts', 'open-in-webstorm.mjs')}"`
      }),
      react(),
      tailwindcss()
    ],
    build: {
      outDir: fromRoot('out/renderer'),
      rollupOptions: { input: fromRoot('apps/desktop/src/renderer/index.html') }
    }
  }
})
