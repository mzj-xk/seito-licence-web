import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { LoginResult } from '@/types/auth'
import { installGuards, safeRedirect } from '../guards'

const Stub = { template: '<div />' }

function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'login', component: Stub, meta: { public: true } },
      { path: '/jobs', name: 'job-list', component: Stub },
      { path: '/parts', name: 'part-list', component: Stub },
      {
        path: '/:pathMatch(.*)*',
        name: 'not-found',
        component: Stub,
        meta: { public: true },
      },
    ],
  })

  installGuards(router)

  return router
}

const session: LoginResult = {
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

describe('router guards', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('未登录访问受保护页：跳登录页并带上 redirect', async () => {
    const router = createTestRouter()

    await router.push('/jobs')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/jobs')
  })

  it('未登录访问登录页：放行', async () => {
    const router = createTestRouter()

    await router.push('/')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBeUndefined()
  })

  it('未登录访问不存在的路径：停在 404', async () => {
    const router = createTestRouter()

    await router.push('/nope')

    expect(router.currentRoute.value.name).toBe('not-found')
  })

  it('已登录访问受保护页：放行', async () => {
    useAuthStore().signIn(session)
    const router = createTestRouter()

    await router.push('/jobs')

    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('已登录访问登录页且无 redirect：回到工单列表', async () => {
    useAuthStore().signIn(session)
    const router = createTestRouter()

    await router.push('/')

    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('已登录访问登录页且带 redirect：回跳原目标', async () => {
    useAuthStore().signIn(session)
    const router = createTestRouter()

    await router.push('/?redirect=/parts')

    expect(router.currentRoute.value.name).toBe('part-list')
  })

  it('已登录访问登录页但 redirect 指向站外：回落到工单列表', async () => {
    useAuthStore().signIn(session)
    const router = createTestRouter()

    await router.push('/?redirect=//evil.com')

    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('会话已过期：清掉会话并按未登录跳转', async () => {
    const auth = useAuthStore()
    auth.signIn({
      ...session,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    })
    const router = createTestRouter()

    await router.push('/jobs')

    expect(auth.signedIn).toBe(false)
    expect(localStorage.getItem('seito.session')).toBeNull()
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/jobs')
  })
})

describe('safeRedirect', () => {
  it('接受站内路径（含 query）', () => {
    expect(safeRedirect('/jobs/J2026-0001?tab=history')).toBe(
      '/jobs/J2026-0001?tab=history',
    )
  })

  it('拒绝站外与协议相对地址', () => {
    expect(safeRedirect('//evil.com')).toBeNull()
    expect(safeRedirect('/\\evil.com')).toBeNull()
    expect(safeRedirect('http://evil.com')).toBeNull()
    expect(safeRedirect('https://evil.com/jobs')).toBeNull()
  })

  it('拒绝空值与非字符串', () => {
    expect(safeRedirect('')).toBeNull()
    expect(safeRedirect(undefined)).toBeNull()
    expect(safeRedirect(['/jobs'])).toBeNull()
  })
})
