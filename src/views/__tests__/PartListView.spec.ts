import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { ApiError } from '@/api/http'
import { modelsApi } from '@/api/models'
import { partsApi } from '@/api/parts'
import type { PartSummary } from '@/types/part'
import PartListView from '../PartListView.vue'

vi.mock('@/api/parts', () => ({
  partsApi: {
    list: vi.fn<() => Promise<PartSummary[]>>(),
    get: vi.fn<() => Promise<PartSummary>>(),
    create: vi.fn<() => Promise<PartSummary>>(),
    update: vi.fn<() => Promise<PartSummary>>(),
    remove: vi.fn<() => Promise<{ code: string; deleted: true }>>(),
    modelsOfPart: vi.fn<() => Promise<Array<{ code: string; nameZh: string; nameEn: string | null }>>>(),
  },
}))

vi.mock('@/api/models', () => ({
  modelsApi: {
    list: vi.fn<() => Promise<unknown[]>>(),
    parts: vi.fn<() => Promise<PartSummary[]>>(),
  },
}))

const part: PartSummary = {
  code: 'PART-001',
  nameZh: '打印頭',
  nameEn: 'Print Head',
  stock: 12,
  minStock: 8,
  maxStock: 30,
  price: 680,
  cost: 420,
  maxDiscount: 10,
  currency: 'HKD',
  iconUrl: null,
  status: 'ACTIVE',
  modelCodes: ['TM-T88'],
}

function mountList() {
  return mount(PartListView, {
    global: {
      plugins: [i18n],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('PartListView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'

    vi.mocked(modelsApi.list).mockResolvedValue([
      { code: 'TM-T88', nameZh: '熱感票據印機', nameEn: 'Printer', brand: 'Epson' },
    ])
    vi.mocked(partsApi.list).mockResolvedValue([part])
  })

  it('渲染零件行：中英名、编号、最少存量、价钱', async () => {
    const wrapper = mountList()
    await flushPromises()

    const row = wrapper.get('[data-testid="part-PART-001"]')
    expect(row.text()).toContain('打印頭')
    expect(row.text()).toContain('Print Head')
    expect(row.text()).toContain('PART-001')
    expect(row.text()).toContain('8')
    expect(row.text()).toContain('680')
  })

  it('默认按最少存量排序，点「编号」切换排序并重新加载', async () => {
    const wrapper = mountList()
    await flushPromises()

    expect(vi.mocked(partsApi.list).mock.calls[0]?.[0]?.sort).toBe(
      'min_stock_desc',
    )

    await wrapper.get('[data-testid="sort-code_asc"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 350))
    await flushPromises()

    expect(vi.mocked(partsApi.list).mock.lastCall?.[0]?.sort).toBe('code_asc')
  })

  it('输入关键字后防抖重新查询', async () => {
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('[data-testid="part-search"]').setValue('打印')
    await new Promise((resolve) => setTimeout(resolve, 350))
    await flushPromises()

    expect(vi.mocked(partsApi.list).mock.lastCall?.[0]?.kw).toBe('打印')
  })

  it('删除需二次确认，确认后调用接口并移除该行', async () => {
    vi.mocked(partsApi.remove).mockResolvedValue({
      code: 'PART-001',
      deleted: true,
    })
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('[data-testid="delete-PART-001"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
    expect(partsApi.remove).not.toHaveBeenCalled()

    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(partsApi.remove).toHaveBeenCalledWith('PART-001')
    expect(wrapper.find('[data-testid="part-PART-001"]').exists()).toBe(false)
  })

  it('删除失败时保留该行并显示具体错误文案', async () => {
    vi.mocked(partsApi.remove).mockRejectedValue(
      new ApiError(404105, 'Part PART-001 not found'),
    )
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('[data-testid="delete-PART-001"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="part-PART-001"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="action-error"]').text()).toContain(
      '零件不存在',
    )
  })

  it('取消删除时不调用接口', async () => {
    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('[data-testid="delete-PART-001"]').trigger('click')
    await wrapper.get('[data-testid="confirm-cancel"]').trigger('click')

    expect(partsApi.remove).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="part-PART-001"]').exists()).toBe(true)
  })
})
