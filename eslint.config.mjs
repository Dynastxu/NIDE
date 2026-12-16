import tseslint from 'typescript-eslint'
import jsdoc from 'eslint-plugin-jsdoc'

/**
 * 只做机械检查：类型归 `pnpm typecheck`，格式归 prettier。
 *
 * `eslint-plugin-jsdoc` 只要求**导出**有文档注释 —— 内部实现允许没有，
 * 否则注释会变成噪音（AGENTS.md 的"文档注释"一节）。
 */
export default tseslint.config(
  {
    ignores: [
      'out/**',
      'vendor/**',
      'dist/**',
      'node_modules/**',
      '.nide-dev/**',
      '.nide-dist/**',
      '.tmp/**',
      '.agents/**',
      '.codegraph/**',
      'coverage/**',
      '**/*.d.ts'
    ]
  },
  ...tseslint.configs.recommended,
  {
    plugins: { jsdoc },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': 'off',
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            ClassDeclaration: true,
            MethodDefinition: true
          }
        }
      ]
    }
  },
  {
    // 脚本与测试不需要"导出必须有 JSDoc"
    files: ['scripts/**/*.mts', '**/test/**/*.ts', '**/test/**/*.tsx'],
    rules: { 'jsdoc/require-jsdoc': 'off', '@typescript-eslint/no-explicit-any': 'off' }
  }
)
