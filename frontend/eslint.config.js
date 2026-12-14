import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { readdirSync } from 'node:fs'
import { defineConfig, globalIgnores } from 'eslint/config'

// Feature-Sliced Design: una feature no importa de otra, y shared/store no importan features.
const features = readdirSync(new URL('./src/features', import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)

const limiteDeFeature = (permitida) => ({
  files: [`src/features/${permitida}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        group: features.filter((f) => f !== permitida).map((f) => `@/features/${f}/**`),
        message: 'Una feature no importa de otra: mové lo compartido a src/shared.',
      }],
    }],
  },
})

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  ...features.map(limiteDeFeature),
  {
    files: ['src/shared/**/*.{ts,tsx}', 'src/store/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['@/features/**'], message: 'shared y store no importan features.' }],
      }],
    },
  },
])
