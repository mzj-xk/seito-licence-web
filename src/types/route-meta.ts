import type { MessageKey } from '@/i18n/types'

export interface AppRouteMeta {
  /** 页面标题的 i18n 键，由 router.afterEach 写入 document.title */
  titleKey?: MessageKey
  /** 是否渲染顶栏与导航，默认 true；登录页这类独立页面设为 false */
  chrome?: boolean
  /** 无需登录即可访问；默认 false，即除登录页与 404 外都要求登录 */
  public?: boolean
}

/**
 * vue-router 5 把 `RouteMeta` 声明在内部 chunk 中，
 * `declare module 'vue-router'` 的接口增强不会与之合并（v4 可以），
 * 所以统一通过这个访问器做一次运行时收窄。
 */
export function readTitleKey(
  meta: Record<PropertyKey, unknown>,
): MessageKey | undefined {
  const value = meta.titleKey
  return typeof value === 'string' ? (value as MessageKey) : undefined
}

export function readChrome(meta: Record<PropertyKey, unknown>): boolean {
  return meta.chrome !== false
}

export function readPublic(meta: Record<PropertyKey, unknown>): boolean {
  return meta.public === true
}
