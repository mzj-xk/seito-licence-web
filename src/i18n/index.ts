import { createI18n } from 'vue-i18n'
import { en } from './messages/en'
import { zhCN, type MessageSchema } from './messages/zh-CN'
import { zhTW } from './messages/zh-TW'

export const SUPPORTED_LOCALES = ['zh-CN', 'zh-TW', 'en'] as const

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: AppLocale = 'zh-TW'

export const LOCALE_STORAGE_KEY = 'seito.locale'

/** 语言名用各自母语展示，不做翻译 */
export const LOCALE_OPTIONS: ReadonlyArray<{
  value: AppLocale
  label: string
}> = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
]

function isAppLocale(value: unknown): value is AppLocale {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  )
}

function matchLocale(language: string): AppLocale | undefined {
  if (isAppLocale(language)) {
    return language
  }

  if (language.startsWith('zh')) {
    return /TW|HK|MO|Hant/i.test(language) ? 'zh-TW' : 'zh-CN'
  }

  return language.startsWith('en') ? 'en' : undefined
}

export function resolveInitialLocale(): AppLocale {
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
  if (isAppLocale(stored)) {
    return stored
  }

  return matchLocale(navigator.language) ?? DEFAULT_LOCALE
}

export const i18n = createI18n<[MessageSchema], AppLocale, false>({
  legacy: false,
  locale: resolveInitialLocale(),
  fallbackLocale: DEFAULT_LOCALE,
  messages: {
    'zh-CN': zhCN,
    'zh-TW': zhTW,
    en,
  },
  datetimeFormats: {
    'zh-CN': {
      short: {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Hong_Kong',
      },
      long: {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Hong_Kong',
      },
    },
    'zh-TW': {
      short: {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Hong_Kong',
      },
      long: {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Hong_Kong',
      },
    },
    en: {
      short: {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        timeZone: 'Asia/Hong_Kong',
      },
      long: {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Hong_Kong',
      },
    },
  },
})

export function setLocale(locale: AppLocale): void {
  i18n.global.locale.value = locale
  localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  document.documentElement.lang = locale
}

export function applyDocumentLocale(locale: AppLocale): void {
  document.documentElement.lang = locale
}

declare module 'vue-i18n' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefineLocaleMessage extends MessageSchema {}
}
