import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { i18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import App from '../App.vue'

const realtimeMock = vi.hoisted(() => ({
  handlers: null as Record<string, unknown> | null,
}))

vi.mock('@/api/auth', () => ({
  authApi: {
    logout: vi.fn<() => Promise<{ loggedOut: boolean }>>(),
  },
}))

vi.mock('@/api/realtime', () => ({
  connectRealtime: vi.fn<
    (
      url: string,
      handlers: Record<string, unknown>,
      token?: string | null,
    ) => { disconnect: () => void }
  >((_url, handlers) => {
    realtimeMock.handlers = handlers
    return { disconnect: vi.fn<() => void>() }
  }),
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

async function mountApp() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        name: 'login',
        component: { template: '<div />' },
        meta: { chrome: false },
      },
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      { path: '/clients', name: 'client-list', component: { template: '<div />' } },
      { path: '/parts', name: 'part-list', component: { template: '<div />' } },
      {
        path: '/charge-rates',
        name: 'charge-rate-list',
        component: { template: '<div />' },
      },
      { path: '/location-test', name: 'location-test', component: { template: '<div />' } },
      {
        path: '/signature-test',
        name: 'signature-test',
        component: { template: '<div />' },
      },
      {
        path: '/delivery-test',
        name: 'delivery-test',
        component: { template: '<div />' },
      },
      {
        path: '/shop-locations',
        name: 'shop-location-list',
        component: { template: '<div />' },
      },
      { path: '/push-test', name: 'push-test', component: { template: '<div />' } },
      { path: '/logs', name: 'logs', component: { template: '<div />' } },
      {
        path: '/database',
        name: 'db-browser',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push('/jobs')
  await router.isReady()

  const wrapper = mount(App, {
    attachTo: document.body,
    global: { plugins: [i18n, router] },
  })
  await flushPromises()

  return { wrapper, router }
}

describe('App header', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(authApi.logout).mockResolvedValue({ loggedOut: true })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('未登录时不显示账号菜单', async () => {
    const { wrapper } = await mountApp()

    expect(wrapper.find('[data-testid="account-trigger"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('收到 session.revoked 时弹提示，确定后回登录页', async () => {
    const auth = useAuthStore()
    auth.signIn(session)

    const { wrapper, router } = await mountApp()

    const onRevoked = realtimeMock.handlers?.onSessionRevoked as
      | (() => void)
      | undefined
    expect(onRevoked).toBeTypeOf('function')
    onRevoked?.()
    await flushPromises()

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="confirm-text"]').text()).toContain(
      '此帳號已在其他裝置登入',
    )

    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(auth.signedIn).toBe(false)
    expect(router.currentRoute.value.name).toBe('login')
    expect(authApi.logout).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('已登录时显示姓名，退出后清空会话并回到登录页', async () => {
    const auth = useAuthStore()
    auth.signIn(session)

    const { wrapper, router } = await mountApp()

    expect(wrapper.get('[data-testid="account-trigger"]').text()).toContain('Zoey')

    await wrapper.get('[data-testid="account-trigger"]').trigger('click')
    await flushPromises()

    const signOut = document.querySelector<HTMLElement>(
      '[data-testid="account-sign-out"]',
    )
    expect(signOut).not.toBeNull()

    signOut?.click()
    await flushPromises()

    expect(auth.signedIn).toBe(false)
    expect(localStorage.getItem('seito.session')).toBeNull()
    expect(router.currentRoute.value.name).toBe('login')
    expect(authApi.logout).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })
})
