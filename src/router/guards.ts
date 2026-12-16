import type { Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { readPublic } from '@/types/route-meta'

/**
 * 只接受站内绝对路径。
 * `//evil.com` 与 `/\evil.com` 会被浏览器当作协议相对 URL 跳去站外，必须拒绝。
 */
export function safeRedirect(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('/')) {
    return null
  }

  if (value.startsWith('//') || value.startsWith('/\\')) {
    return null
  }

  return value
}

/**
 * 全局路由守卫：登录页与 404 之外的页面都要求已登录。
 * 只做展示层拦截，真正的校验在后端。
 */
export function installGuards(router: Router): void {
  router.beforeEach((to) => {
    const auth = useAuthStore()

    // 过期会话先清掉，后面按未登录处理
    if (auth.signedIn && auth.expired) {
      auth.signOut()
    }

    if (readPublic(to.meta)) {
      // 已登录还去登录页：回跳来源页，没有就进工单列表
      if (to.name === 'login' && auth.signedIn) {
        return safeRedirect(to.query.redirect) ?? { name: 'job-list' }
      }

      return true
    }

    if (!auth.signedIn) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }

    return true
  })
}
