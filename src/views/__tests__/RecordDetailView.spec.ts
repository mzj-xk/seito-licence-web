import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { recordsApi } from '@/api/records'
import type { ServiceRecordDetail } from '@/types/record'
import RecordDetailView from '../RecordDetailView.vue'

vi.mock('@/api/records', () => ({
  recordsApi: { get: vi.fn<() => Promise<ServiceRecordDetail>>() },
}))

const record: ServiceRecordDetail = {
  srNo: 'SR240622',
  type: 'SR',
  jobNo: '2505-00691',
  shopCode: 'S20479',
  shopName: '稻香-尖沙咀店',
  clientCode: 'C92002',
  clientName: '稻香集團',
  staffId: '0022745',
  repairedAt: '2025-05-13T09:36:56.572Z',
  arrivedAt: '2025-05-13T07:50:00.000Z',
  departedAt: '2025-05-13T08:00:00.000Z',
  remark: '客戶決定暫不維修',
  devices: [
    {
      sn: 'F6KA08010029',
      modelCode: 'I1118',
      modelNameZh: 'Bixolon Printer SRP275C',
      modelNameEn: 'Bixolon Printer SRP275C',
      problem: 'Printing fuzzy',
      problemSet: 'Printer Problem',
      problemCause: 'Others Support',
      solution: null,
      remark: '調整托架後正常',
    },
  ],
}

async function mountRecord(detail: ServiceRecordDetail) {
  vi.mocked(recordsApi.get).mockResolvedValue(detail)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      {
        path: '/jobs/:jobId',
        name: 'job-detail',
        component: { template: '<div />' },
      },
      {
        path: '/records/:srNo',
        name: 'record-detail',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(`/records/${detail.srNo}`)
  await router.isReady()

  const wrapper = mount(RecordDetailView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return { wrapper, router }
}

describe('RecordDetailView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('展示只读标记、单号与门店信息', async () => {
    const { wrapper } = await mountRecord(record)

    expect(recordsApi.get).toHaveBeenCalledWith('SR240622')
    expect(wrapper.text()).toContain('只讀')
    expect(wrapper.get('[data-testid="record-no"]').text()).toBe('SR240622')
    expect(wrapper.get('[data-testid="record-shop"]').text()).toBe(
      '稻香-尖沙咀店',
    )
    expect(wrapper.text()).toContain('稻香集團')
  })

  it('设备表显示 5 个只读字段', async () => {
    const { wrapper } = await mountRecord(record)

    const table = wrapper.get('[data-testid="record-devices"]')
    expect(table.text()).toContain('F6KA08010029')
    expect(table.text()).toContain('Bixolon Printer SRP275C')
    expect(table.text()).toContain('Printing fuzzy')
    expect(table.text()).toContain('Printer Problem')
    expect(table.text()).toContain('Others Support')
    expect(table.text()).toContain('調整托架後正常')
  })

  it('没有设备明细时显示空态', async () => {
    const { wrapper } = await mountRecord({ ...record, devices: [] })

    expect(wrapper.text()).toContain('此維修單沒有設備明細')
  })

  it('返回按钮指向关联工单', async () => {
    const { wrapper } = await mountRecord(record)

    const link = wrapper
      .get('[data-testid="record-back"]')
      .findComponent(RouterLinkStub)
    expect(link.props('to')).toEqual({
      name: 'job-detail',
      params: { jobId: '2505-00691' },
    })
  })
})
