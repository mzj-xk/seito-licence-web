import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import LoginView from '../LoginView.vue'

async function mountLogin() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'login', component: { template: '<div />' } },
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  await router.isReady()

  const wrapper = mount(LoginView, { global: { plugins: [i18n, router] } })
  await flushPromises()

  return { wrapper, router }
}

describe('LoginView', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh-TW'
  })

  it('账号或密码为空时登录按钮禁用', async () => {
    const { wrapper } = await mountLogin()

    expect(wrapper.get('[data-testid="login-submit"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-testid="login-username"]').setValue('1000001')
    expect(wrapper.get('[data-testid="login-submit"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-testid="login-password"]').setValue('secret')
    expect(wrapper.get('[data-testid="login-submit"]').attributes('disabled')).toBeUndefined()
  })

  it('账号与密码都填好后登录，跳转到工单列表', async () => {
    const { wrapper, router } = await mountLogin()

    await wrapper.get('[data-testid="login-username"]').setValue('1000001')
    await wrapper.get('[data-testid="login-password"]').setValue('secret')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('job-list')
  })

  it('只输入空格不算填写账号', async () => {
    const { wrapper } = await mountLogin()

    await wrapper.get('[data-testid="login-username"]').setValue('   ')
    await wrapper.get('[data-testid="login-password"]').setValue('secret')

    expect(wrapper.get('[data-testid="login-submit"]').attributes('disabled')).toBeDefined()
  })
})
