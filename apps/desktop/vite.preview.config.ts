import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * 窗口预览的 Vite 配置。
 *
 * 只做一件事：在浏览器里渲染窗口的 client 半，不启动 Electron、不建 Cordis 树。
 * 好处是窗口界面写完就能看，不用等主进程 / preload / 客户端树全部接通。
 *
 * 用法：`pnpm dev:preview`，然后打开 `http://localhost:5173/preview.html`，
 * 用查询参数切换窗口：`?window=window-error&missing=window-project`。
 */

const fromHere = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: fromHere('.'),
  plugins: [react()],
  resolve: {
    alias: {
      '@nide/window-error/client': fromHere('../../packages/window-error/src/client/index.ts'),
      '@nide/ui/templates': fromHere('../../packages/ui/src/templates/index.ts'),
      '@nide/ui': fromHere('../../packages/ui/src/index.ts')
    }
  },
  server: {
    open: '/preview.html'
  },
  build: {
    outDir: fromHere('../../.tmp/preview-dist'),
    emptyOutDir: true,
    rollupOptions: { input: fromHere('preview.html') }
  }
})
