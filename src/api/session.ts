import { ElMessage } from 'element-plus'
import type { Router } from 'vue-router'
import { i18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { setUnauthorizedHandler } from './http'

/**
 * 会话失效（token 失效 / 他机登录 / 过期）时统一登出并回到登录页。
 * 只在仍处于登录态时处理，并发 401 因此只会跳转一次。
 */
export function handleSessionInvalid(router: Router): void {
  const auth = useAuthStore()

  if (!auth.signedIn) {
    return
  }

  const redirect = router.currentRoute.value.fullPath
  auth.signOut()

  if (router.currentRoute.value.name === 'login') {
    return
  }

  ElMessage.warning(i18n.global.t('auth.sessionExpired'))
  void router.replace({ name: 'login', query: { redirect } })
}

export function installUnauthorizedHandler(router: Router): void {
  setUnauthorizedHandler(() => handleSessionInvalid(router))
}
