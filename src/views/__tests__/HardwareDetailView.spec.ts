import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { hardwareApi } from '@/api/hardware'
import type { HardwareDetail } from '@/types/hardware'
import HardwareDetailView from '../HardwareDetailView.vue'

vi.mock('@/api/hardware', () => ({
  hardwareApi: { detail: vi.fn<() => Promise<HardwareDetail>>() },
}))

const detail: HardwareDetail = {
  id: 'ITEM01',
  sn: 'F6KA08010029',
  model: {
    code: 'I1118',
    nameZh: 'Bixolon Printer SRP275C',
    nameEn: 'Bixolon Printer SRP275C',
    brand: 'Bixolon',
  },
  equipmentType: { code: 'PRINTER', nameZh: '印表機', nameEn: 'Printer' },
  equipmentStatus: 'CUSTOMER',
  status: 'IN_USE',
  warrantyScope: 'LABOUR_ONLY',
  warrantyStart: null,
  warrantyEnd: null,
  currentWarrantyScope: null,
  currentWarrantyStart: null,
  currentWarrantyEnd: null,
  deliveredAt: null,
  startUseDate: null,
  location: null,
  locationAdditional: null,
  remark: null,
  shop: { shopCode: 'S20479', name: 'S20479' },
  client: { clientCode: 'C92002', name: 'C92002' },
  records: [
    {
      srNo: 'SR240622',
      sn: 'F6KA08010029',
      type: 'SR',
      repairedAt: '2025-05-13T09:36:56.572Z',
      jobId: '2505-00691',
      jobNo: '2505-00691',
      staffId: '0022745',
      problem: 'Printing fuzzy',
      problemSet: 'Printer Problem',
      problemCause: 'Others Support',
      solution: null,
      remark: '調整托架後正常',
    },
  ],
}

async function mountDetail(data: HardwareDetail) {
  vi.mocked(hardwareApi.detail).mockResolvedValue(data)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      {
        path: '/shops/:shopCode',
        name: 'shop-detail',
        component: { template: '<div />' },
      },
      {
        path: '/hardware/:sn',
        name: 'hardware-detail',
        component: { template: '<div />' },
      },
      {
        path: '/records/:srNo',
        name: 'record-detail',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(`/hardware/${data.sn}`)
  await router.isReady()

  const wrapper = mount(HardwareDetailView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return { wrapper, router }
}

describe('HardwareDetailView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('展示设备资料与维修记录', async () => {
    const { wrapper } = await mountDetail(detail)

    expect(wrapper.get('[data-testid="hardware-sn"]').text()).toBe(
      'F6KA08010029',
    )
    const table = wrapper.get('[data-testid="record-table"]')
    expect(table.text()).toContain('SR240622')
    expect(table.text()).toContain('Printing fuzzy')
  })

  it('点击维修记录进入只读详情', async () => {
    const { wrapper, router } = await mountDetail(detail)

    await wrapper.get('[data-testid="record-table"] tbody tr').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('record-detail')
    expect(router.currentRoute.value.params.srNo).toBe('SR240622')
  })

  it('没有维修记录时显示空态', async () => {
    const { wrapper } = await mountDetail({ ...detail, records: [] })

    expect(wrapper.text()).toContain('此設備暫無維修記錄')
  })
})
