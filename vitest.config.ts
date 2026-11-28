import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

/**
 * 测试只跑**不依赖 Electron** 的部分：`core` 的纯规则、host 能力的服务、
 * `ui` 的插槽注册表。需要窗口或真实 IPC 的行为靠手动跑应用验证。
 *
 * 别名与 tsconfig 的 paths 保持一致：少一个，被测模块内部的 `@nide/core/...`
 * 就会解析失败。
 */
const pkg = (name: string): string => resolve('packages', name, 'src')

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@nide\/core\//, replacement: `${pkg('core')}/` },
      { find: /^@nide\/ui\//, replacement: `${pkg('ui')}/` },
      { find: /^@nide\/sdk\//, replacement: `${pkg('sdk')}/` },
      { find: /^@nide\/log\//, replacement: `${pkg('log')}/` },
      { find: '@nide/core', replacement: resolve(pkg('core'), 'index.ts') },
      { find: '@nide/ui', replacement: resolve(pkg('ui'), 'index.ts') },
      { find: '@nide/sdk', replacement: resolve(pkg('sdk'), 'index.ts') },
      { find: '@nide/log', replacement: resolve(pkg('log'), 'index.ts') },
      { find: '@nide/host', replacement: resolve(pkg('host'), 'index.ts') },
      { find: '@nide/windows-launcher', replacement: resolve(pkg('windows-launcher'), 'index.ts') },
      { find: '@nide/project', replacement: resolve(pkg('project'), 'index.ts') },
      { find: '@nide/fs', replacement: resolve(pkg('fs'), 'index.ts') },
      { find: '@nide/yaml', replacement: resolve(pkg('yaml'), 'index.ts') }
    ]
  },
  // 与 tsconfig 的 `jsx: react-jsx` 保持一致；不然测试里的 .tsx 会按 classic JSX 编译
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
    include: [
      'packages/**/test/**/*.test.ts',
      'packages/**/test/**/*.test.tsx',
      'apps/**/test/**/*.test.ts',
      'apps/**/test/**/*.test.tsx'
    ],
    /* 第 0 步（脚手架）还没有测试；有第二个包起就不再需要这条 */
    passWithNoTests: true,
    clearMocks: true
  }
})
