import regexp from 'eslint-plugin-regexp'
import { defineConfig } from 'oxlint'

export default defineConfig({
  plugins: ['eslint', 'typescript', 'unicorn', 'oxc', 'vitest'],
  jsPlugins: ['eslint-plugin-regexp'],
  env: {
    browser: true,
  },
  categories: {
    correctness: 'error',
  },
  ignorePatterns: ['dist/**', 'coverage/**', 'docs/**'],
  rules: {
    ...regexp.configs['flat/recommended'].rules,
    'no-console': 'warn',
    'no-debugger': 'warn',
  },
})
