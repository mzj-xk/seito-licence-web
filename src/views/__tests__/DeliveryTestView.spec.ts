import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { ApiError } from '@/api/http'
import { deliveryApi } from '@/api/delivery'
import type {
  DeliveryTokenResult,
  SrDocumentResult,
} from '@/api/delivery'
import DeliveryTestView from '../DeliveryTestView.vue'

vi.mock('@/api/delivery', () => ({
  deliveryApi: {
    generateDocument: vi.fn<() => Promise<SrDocumentResult>>(),
    createToken: vi.fn<() => Promise<DeliveryTokenResult>>(),
  },
}))

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn<() => Promise<string>>(
      async () => 'data:image/png;base64,qr',
    ),
  },
}))

function mountView() {
  return mount(DeliveryTestView, { global: { plugins: [i18n] } })
}

describe('DeliveryTestView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(deliveryApi.generateDocument).mockResolvedValue({
      srNo: 'SR999001',
      sizeBytes: 86_249,
      generatedAt: '2026-12-24T06:53:54.000Z',
    })
    vi.mocked(deliveryApi.createToken).mockResolvedValue({
      token: 'tk',
      downloadUrl: 'http://192.168.6.106:3000/api/d/tk',
      expiresAt: '2026-12-31T06:53:54.000Z',
    })
  })

  it('生成电子工单后显示文件大小', async () => {
    const wrapper = mountView()

    await wrapper.get('[data-testid="generate-document"]').trigger('click')
    await flushPromises()

    expect(deliveryApi.generateDocument).toHaveBeenCalledWith('SR999001', {
      blank: true,
    })
    expect(wrapper.get('[data-testid="document-info"]').text()).toContain(
      '84 KB',
    )
  })

  it('生成二维码后显示图片、链接与有效期', async () => {
    const wrapper = mountView()

    await wrapper.get('[data-testid="create-qr"]').trigger('click')
    await flushPromises()

    expect(deliveryApi.createToken).toHaveBeenCalledWith('SR999001')
    expect(
      wrapper.get('[data-testid="delivery-qr"]').attributes('src'),
    ).toBe('data:image/png;base64,qr')
    expect(wrapper.get('[data-testid="delivery-url"]').text()).toContain(
      '/api/d/tk',
    )
    expect(wrapper.find('[data-testid="delivery-expires"]').exists()).toBe(true)
  })

  it('接口失败时显示错误码', async () => {
    vi.mocked(deliveryApi.createToken).mockRejectedValue(
      new ApiError(409000, 'conflict'),
    )

    const wrapper = mountView()
    await wrapper.get('[data-testid="create-qr"]').trigger('click')
    await flushPromises()

    const alert = wrapper.get('[data-testid="delivery-error"]')
    expect(alert.text()).toContain('409000')
  })

  it('未填 SR 单号时提示且不调接口', async () => {
    const wrapper = mountView()
    await wrapper.get('[data-testid="delivery-sr"]').setValue('   ')
    await wrapper.get('[data-testid="generate-document"]').trigger('click')
    await flushPromises()

    expect(deliveryApi.generateDocument).not.toHaveBeenCalled()
  })
})
