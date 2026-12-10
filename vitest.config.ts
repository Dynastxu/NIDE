import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

/**
 * 测试只跑**不依赖 Electron** 的部分：`core` 的纯规则、host 能力的服务、
 * `ui` 的插槽注册表、窗口的 client 组件。需要窗口或真实 IPC 的行为靠手动跑应用验证。
 *
 * 别名与 tsconfig 的 paths 保持一致：少一个，被测模块内部的 `@nide/core/...`
 * 就会解析失败。子路径（`@nide/window-error/client`）走正则别名，包根走精确别名。
 */
const pkg = (dir: string): string => resolve('packages', dir, 'src')

/** 所有包：加了包记得在这里补一行（否则子路径解析不到）。 */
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

export default defineConfig({
  resolve: {
    alias: [
      ...PACKAGES.map(([name, dir]) => ({
        find: new RegExp(`^@nide/${name}/`),
        replacement: `${pkg(dir)}/`
      })),
      ...PACKAGES.map(([name, dir]) => ({
        find: `@nide/${name}`,
        replacement: resolve(pkg(dir), 'index.ts')
      }))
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
    passWithNoTests: true,
    clearMocks: true
  }
})
