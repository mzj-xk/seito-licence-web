import { beforeEach, describe, expect, it } from 'vitest'
import { i18n, SUPPORTED_LOCALES } from '@/i18n'
import { readTitleKey } from '@/types/route-meta'
import router, { applyDocumentTitle } from '../index'

function resolveKey(messages: unknown, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (acc, part) =>
        typeof acc === 'object' && acc !== null
          ? (acc as Record<string, unknown>)[part]
          : undefined,
      messages,
    )
}

describe('router titles', () => {
  it('每个路由都声明了 titleKey，且三种语言下都能解析出非空文案', () => {
    for (const route of router.getRoutes()) {
      // 重定向路由不需要标题
      if (route.redirect !== undefined) {
        continue
      }

      const titleKey = readTitleKey(route.meta)

      expect(titleKey).toBeTruthy()

      for (const locale of SUPPORTED_LOCALES) {
        const messages = i18n.global.getLocaleMessage(locale)
        const text = resolveKey(messages, titleKey as string)

        expect(typeof text).toBe('string')
        expect((text as string).trim().length).toBeGreaterThan(0)
      }
    }
  })

  describe('applyDocumentTitle', () => {
    beforeEach(() => {
      i18n.global.locale.value = 'zh-TW'
    })

    it('按当前语言写入 document.title', () => {
      applyDocumentTitle('notFound.title')
      expect(document.title).toBe('頁面不存在')

      i18n.global.locale.value = 'en'
      applyDocumentTitle('notFound.title')
      expect(document.title).toBe('Page not found')
    })

    it('未指定 titleKey 时回退到平台名', () => {
      applyDocumentTitle()
      expect(document.title).toBe('Seito Licence')
    })
  })
})
