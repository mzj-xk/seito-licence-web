import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { i18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { handleSessionInvalid } from '../session'

vi.mock('element-plus', () => ({
  ElMessage: { warning: vi.fn<() => void>() },
}))

const session = {
  token: 'token-abc',
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  staff: {
    staffId: '0001234',
    name: 'Zoey',
    nameEn: null,
    position: null,
    initials: 'Z',
  },
}

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'login', component: { template: '<div />' } },
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
    ],
  })
}

describe('handleSessionInvalid', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('已登录时清会话、提示并带 redirect 跳登录页', async () => {
    useAuthStore().signIn(session)
    const router = createTestRouter()
    await router.push('/jobs')

    handleSessionInvalid(router)
    await flushPromises()

    expect(useAuthStore().signedIn).toBe(false)
    expect(localStorage.getItem('seito.session')).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/jobs')
  })

  it('未登录时什么都不做', async () => {
    const router = createTestRouter()
    await router.push('/jobs')

    handleSessionInvalid(router)

    expect(ElMessage.warning).not.toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('已在登录页时只清会话，不重复提示与跳转', async () => {
    useAuthStore().signIn(session)
    const router = createTestRouter()
    await router.push('/')

    handleSessionInvalid(router)

    expect(useAuthStore().signedIn).toBe(false)
    expect(ElMessage.warning).not.toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBeUndefined()
  })
})
