import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { authApi } from '@/api/auth'
import { ApiError } from '@/api/http'
import LoginView from '../LoginView.vue'

vi.mock('@/api/auth', () => ({
  authApi: {
    sendOtp: vi.fn<() => Promise<unknown>>(),
    verifyOtp: vi.fn<() => Promise<unknown>>(),
  },
}))

async function mountLogin(path = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'login', component: { template: '<div />' } },
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      { path: '/parts', name: 'part-list', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()

  const wrapper = mount(LoginView, { global: { plugins: [i18n, router] } })
  await flushPromises()

  return { wrapper, router }
}

const loginResult = {
  token: 'token-abc',
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  staff: {
    staffId: '0001234',
    name: 'Zoey',
    nameEn: null,
    position: '現場支援工程師',
    initials: 'Z',
  },
}

function mockLoginSuccess() {
  vi.mocked(authApi.verifyOtp).mockResolvedValue(loginResult)
}

async function submitCode(
  wrapper: Awaited<ReturnType<typeof mountLogin>>['wrapper'],
) {
  await requestCode(wrapper)
  await wrapper.get('[data-testid="login-code"]').setValue('123456')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

async function requestCode(wrapper: Awaited<ReturnType<typeof mountLogin>>['wrapper']) {
  await wrapper.get('[data-testid="login-staff-id"]').setValue('0001234')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('LoginView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    localStorage.clear()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(authApi.sendOtp).mockResolvedValue({
      emailMasked: 'z***@seitopos.com',
      expiresAt: '2026-12-16T10:00:00.000Z',
      cooldownEndsAt: new Date(Date.now() + 60_000).toISOString(),
    })
  })

  it('工号为空时「获取验证码」禁用', async () => {
    const { wrapper } = await mountLogin()

    expect(
      wrapper.get('[data-testid="login-send-code"]').attributes('disabled'),
    ).toBeDefined()

    await wrapper.get('[data-testid="login-staff-id"]').setValue('0001234')
    expect(
      wrapper.get('[data-testid="login-send-code"]').attributes('disabled'),
    ).toBeUndefined()
  })

  it('提交工号后发码，进入验证码步骤并显示脱敏邮箱', async () => {
    const { wrapper } = await mountLogin()

    await requestCode(wrapper)

    expect(authApi.sendOtp).toHaveBeenCalledWith('0001234')
    expect(wrapper.get('[data-testid="login-sent-to"]').text()).toContain(
      'z***@seitopos.com',
    )
    expect(wrapper.find('[data-testid="login-code"]').exists()).toBe(true)
  })

  it('工号不存在时显示错误文案，停留在第一步', async () => {
    vi.mocked(authApi.sendOtp).mockRejectedValue(new ApiError(404104, 'not found'))

    const { wrapper } = await mountLogin()
    await requestCode(wrapper)

    expect(wrapper.get('[data-testid="login-error"]').text()).toContain(
      '員工不存在',
    )
    expect(wrapper.find('[data-testid="login-code"]').exists()).toBe(false)
  })

  it('验证码不足 6 位时「登录」禁用', async () => {
    const { wrapper } = await mountLogin()
    await requestCode(wrapper)

    await wrapper.get('[data-testid="login-code"]').setValue('123')
    expect(
      wrapper.get('[data-testid="login-verify"]').attributes('disabled'),
    ).toBeDefined()

    await wrapper.get('[data-testid="login-code"]').setValue('123456')
    expect(
      wrapper.get('[data-testid="login-verify"]').attributes('disabled'),
    ).toBeUndefined()
  })

  it('验证码错误时显示错误文案', async () => {
    vi.mocked(authApi.verifyOtp).mockRejectedValue(new ApiError(401103, 'bad code'))

    const { wrapper } = await mountLogin()
    await requestCode(wrapper)
    await wrapper.get('[data-testid="login-code"]').setValue('000000')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-testid="login-error"]').text()).toContain(
      '驗證碼不正確',
    )
  })

  it('验证码正确时保存 token 并跳转工单列表', async () => {
    mockLoginSuccess()

    const { wrapper, router } = await mountLogin()
    await submitCode(wrapper)

    expect(authApi.verifyOtp).toHaveBeenCalledWith('0001234', '123456', false)
    expect(router.currentRoute.value.name).toBe('job-list')
    expect(localStorage.getItem('seito.session')).toContain('token-abc')
  })

  it('已有活跃会话时弹确认框，确认后带 force 重试', async () => {
    vi.mocked(authApi.verifyOtp)
      .mockRejectedValueOnce(new ApiError(409200, 'session active'))
      .mockResolvedValueOnce(loginResult)

    const { wrapper, router } = await mountLogin()
    await submitCode(wrapper)

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="confirm-title"]').text()).toContain(
      '此工號已在其他裝置登入',
    )
    expect(wrapper.get('[data-testid="confirm-text"]').text()).toContain(
      '0001234',
    )

    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(authApi.verifyOtp).toHaveBeenLastCalledWith(
      '0001234',
      '123456',
      true,
    )
    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('确认框点取消时不会重试登录', async () => {
    vi.mocked(authApi.verifyOtp).mockRejectedValueOnce(
      new ApiError(409200, 'session active'),
    )

    const { wrapper, router } = await mountLogin()
    await submitCode(wrapper)

    await wrapper.get('[data-testid="confirm-cancel"]').trigger('click')
    await flushPromises()

    expect(authApi.verifyOtp).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.name).toBe('login')
    expect(wrapper.find('[data-testid="login-code"]').exists()).toBe(true)
  })

  it('登录成功后回跳 redirect 指定的页面', async () => {
    mockLoginSuccess()

    const { wrapper, router } = await mountLogin('/?redirect=/parts')
    await submitCode(wrapper)

    expect(router.currentRoute.value.name).toBe('part-list')
  })

  it('redirect 指向站外时回落到工单列表', async () => {
    mockLoginSuccess()

    const { wrapper, router } = await mountLogin('/?redirect=//evil.com')
    await submitCode(wrapper)

    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('「更换工号」回到第一步并清空验证码', async () => {
    const { wrapper } = await mountLogin()
    await requestCode(wrapper)
    await wrapper.get('[data-testid="login-code"]').setValue('123456')

    await wrapper.get('[data-testid="login-change-staff"]').trigger('click')

    expect(wrapper.find('[data-testid="login-staff-id"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="login-code"]').exists()).toBe(false)
  })

  it('发码成功后「重新获取」进入冷却倒计时，倒计时结束恢复', async () => {
    vi.useFakeTimers()

    try {
      const { wrapper } = await mountLogin()
      await requestCode(wrapper)

      const resend = wrapper.get('[data-testid="login-resend"]')
      expect(resend.attributes('disabled')).toBeDefined()
      expect(resend.text()).toContain('60')

      vi.advanceTimersByTime(1000)
      await wrapper.vm.$nextTick()
      expect(resend.text()).toContain('59')

      vi.advanceTimersByTime(60_000)
      await wrapper.vm.$nextTick()
      expect(resend.attributes('disabled')).toBeUndefined()
      expect(resend.text()).toContain('重新取得')
    } finally {
      vi.useRealTimers()
    }
  })

  it('服务端返回 429200 时按 retryAfterSec 进入冷却，不弹错误提示', async () => {
    // 场景：页面刷新后本地无冷却，服务端仍在冷却期
    vi.mocked(authApi.sendOtp).mockRejectedValue(
      new ApiError(429200, 'cooldown', undefined, {
        retryAfterSec: 42,
        cooldownEndsAt: new Date(Date.now() + 42_000).toISOString(),
      }),
    )

    const { wrapper } = await mountLogin()
    await requestCode(wrapper)

    const send = wrapper.get('[data-testid="login-send-code"]')
    expect(send.attributes('disabled')).toBeDefined()
    expect(send.text()).toContain('42')
    expect(wrapper.find('[data-testid="login-error"]').exists()).toBe(false)
  })
})
