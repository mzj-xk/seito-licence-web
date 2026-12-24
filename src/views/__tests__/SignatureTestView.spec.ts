import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { shopsApi } from '@/api/shops'
import { uploadsApi } from '@/api/uploads'
import type { ShopDetail } from '@/types/shop'
import SignatureTestView from '../SignatureTestView.vue'

vi.mock('@/api/shops', () => ({
  shopsApi: {
    get: vi.fn<() => Promise<ShopDetail>>(),
  },
}))

vi.mock('@/api/uploads', () => ({
  uploadsApi: {
    upload: vi.fn<() => Promise<unknown>>(),
  },
}))

const shop = {
  shopCode: 'S93002',
  clientCode: 'C93002',
  clientName: '海底捞集团',
  name: '海底捞天河汽车客运站店',
  nameEn: null,
  address1: '广州市天河区天河汽车客运站',
  address2: null,
  address3: null,
  contact: null,
  tel: null,
  region: 'CN',
  maActive: true,
  client: { clientCode: 'C93002', name: '海底捞集团' },
  lat: null,
  lng: null,
  coordSystem: null,
  broadbandCompany: null,
  broadbandExpiry: null,
  fixedIp: false,
  currentIp: null,
  method1: null,
  port1: null,
  method2: null,
  port2: null,
  remoteContact: null,
  remoteRemark: null,
  remoteUpdatedAt: null,
  createdAt: '',
  updatedAt: '',
} as ShopDetail

/** jsdom 没有 canvas 实现：桩掉 2d context 与 toBlob */
const ctxStub = {
  scale: vi.fn<() => void>(),
  beginPath: vi.fn<() => void>(),
  moveTo: vi.fn<() => void>(),
  lineTo: vi.fn<() => void>(),
  stroke: vi.fn<() => void>(),
  clearRect: vi.fn<() => void>(),
  lineWidth: 0,
  lineCap: '',
  lineJoin: '',
  strokeStyle: '',
}

async function mountView() {
  const wrapper = mount(SignatureTestView, {
    global: { plugins: [i18n] },
  })
  await flushPromises()
  return wrapper
}

describe('SignatureTestView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(shopsApi.get).mockResolvedValue(shop)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctxStub as unknown as CanvasRenderingContext2D,
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (callback) => callback(new Blob(['png'], { type: 'image/png' })),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('显示模拟门店的名称与地址', async () => {
    const wrapper = await mountView()

    const text = wrapper.get('[data-testid="signature-shop"]').text()
    expect(text).toContain('海底捞天河汽车客运站店')
    expect(text).toContain('广州市天河区天河汽车客运站')
  })

  it('未签名时点保存只提示，不上传', async () => {
    const wrapper = await mountView()

    await wrapper.get('[data-testid="signature-save"]').trigger('click')
    await flushPromises()

    expect(uploadsApi.upload).not.toHaveBeenCalled()
  })

  it('签名后保存会上传 PNG 并显示预览与 URL', async () => {
    vi.mocked(uploadsApi.upload).mockResolvedValue({
      url: '/uploads/sig-test.png',
      size: 3,
      mimeType: 'image/png',
    })

    const wrapper = await mountView()
    const canvas = wrapper.get('[data-testid="signature-canvas"]')
    await canvas.trigger('pointerdown', { clientX: 10, clientY: 10 })
    await canvas.trigger('pointermove', { clientX: 20, clientY: 20 })
    await wrapper.get('[data-testid="signature-save"]').trigger('click')
    await flushPromises()

    expect(uploadsApi.upload).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-testid="signature-url"]').text()).toBe(
      '/uploads/sig-test.png',
    )
    expect(wrapper.get('[data-testid="signature-preview"]').attributes('src')).toBe(
      '/uploads/sig-test.png',
    )
  })

  it('清除后预览与 URL 消失', async () => {
    vi.mocked(uploadsApi.upload).mockResolvedValue({
      url: '/uploads/sig-test.png',
      size: 3,
      mimeType: 'image/png',
    })

    const wrapper = await mountView()
    const canvas = wrapper.get('[data-testid="signature-canvas"]')
    await canvas.trigger('pointerdown', { clientX: 10, clientY: 10 })
    await canvas.trigger('pointermove', { clientX: 20, clientY: 20 })
    await wrapper.get('[data-testid="signature-save"]').trigger('click')
    await flushPromises()

    await wrapper.get('[data-testid="signature-clear"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="signature-preview"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="signature-url"]').exists()).toBe(false)
  })
})
