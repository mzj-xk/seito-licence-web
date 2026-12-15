import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginVitest from '@vitest/eslint-plugin'
import pluginVueI18n from '@intlify/eslint-plugin-vue-i18n'
import pluginOxlint from 'eslint-plugin-oxlint'
import skipFormatting from 'eslint-config-prettier/flat'

// To allow more languages other than `ts` in `.vue` files, uncomment the following lines:
// import { configureVueProject } from '@vue/eslint-config-typescript'
// configureVueProject({ scriptLangs: ['ts', 'tsx'] })
// More info at https://github.com/vuejs/eslint-config-typescript/#advanced-setup

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**']),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/*'],
  },

  ...pluginVueI18n.configs['flat/base'],
  {
    name: 'app/i18n-no-raw-text',
    files: ['src/**/*.vue'],
    rules: {
      // 三语强制：模板里不允许出现裸文本，一律走 t()
      '@intlify/vue-i18n/no-raw-text': [
        'error',
        {
          // 纯标点/符号/数字不需要翻译（如 × · … 123）；规则内部固定用 u flag
          ignorePattern: '^[\\s\\d\\p{P}\\p{S}]*$',
          ignoreText: ['Seito Licence'],
          // 这些属性同样面向用户，必须走 t()
          attributes: {
            '/.+/': ['title', 'placeholder', 'aria-label', 'alt'],
          },
        },
      ],
    },
  },

  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),

  skipFormatting,
)
