import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { devicesApi } from '@/api/devices'
import type { PushTestResult } from '@/api/devices'
import PushTestView from '../PushTestView.vue'

vi.mock('@/firebase', () => ({
  vapidKey: undefined,
  getMessagingIfSupported: vi.fn<() => Promise<null>>().mockResolvedValue(null),
}))

vi.mock('@/api/devices', () => ({
  devicesApi: {
    registerPushToken: vi.fn<() => Promise<{ registered: boolean }>>(),
    sendTestPush: vi.fn<() => Promise<PushTestResult>>(),
  },
}))

function mountView() {
  return mount(PushTestView, {
    global: {
      plugins: [i18n],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('PushTestView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('渲染标题、VAPID 未配置提示与两个按钮', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('推播測試')
    expect(wrapper.text()).toContain('未設定')
    expect(wrapper.find('[data-testid="enable-push"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="send-test-push"]').exists()).toBe(true)
  })

  it('点击发送调用测试推送接口', async () => {
    vi.mocked(devicesApi.sendTestPush).mockResolvedValue({
      enabled: true,
      dryRun: true,
      tokens: 1,
      successCount: 0,
      failureCount: 0,
    })

    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-testid="send-test-push"]').trigger('click')
    await flushPromises()

    expect(devicesApi.sendTestPush).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-testid="push-result"]').text()).toContain('1')
  })
})
