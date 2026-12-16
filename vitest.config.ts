import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      exclude: [...configDefaults.exclude, 'e2e/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      /**
       * element-plus 必须由 Vite 处理：它的 ESM 构建依赖 async-validator 的 ESM 入口，
       * 交给 Node 原生解析会拿到 CJS 版本，默认导出经互操作后不是构造函数，
       * el-form 的 rules 校验会静默通过。
       */
      server: { deps: { inline: ['element-plus'] } },
    },
  }),
)
