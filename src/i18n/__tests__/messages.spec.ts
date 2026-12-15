import { describe, expect, it } from 'vitest'
import { en } from '../messages/en'
import { zhCN } from '../messages/zh-CN'
import { zhTW } from '../messages/zh-TW'

function flatten(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === 'object' && child !== null
      ? flatten(child, path)
      : [path]
  })
}

describe('i18n messages', () => {
  const referenceKeys = flatten(zhCN).sort()

  it('zh-TW 与 zh-CN 的键完全一致', () => {
    expect(flatten(zhTW).sort()).toEqual(referenceKeys)
  })

  it('en 与 zh-CN 的键完全一致', () => {
    expect(flatten(en).sort()).toEqual(referenceKeys)
  })

  it('所有语言的文案都非空', () => {
    for (const messages of [zhCN, zhTW, en]) {
      const values = Object.values(flattenValues(messages))
      expect(values.every((value) => value.trim().length > 0)).toBe(true)
    }
  })
})

function flattenValues(value: object, prefix = ''): Record<string, string> {
  return Object.entries(value).reduce<Record<string, string>>(
    (acc, [key, child]) => {
      const path = prefix ? `${prefix}.${key}` : key
      if (typeof child === 'object' && child !== null) {
        Object.assign(acc, flattenValues(child, path))
      } else {
        acc[path] = String(child)
      }
      return acc
    },
    {},
  )
}
