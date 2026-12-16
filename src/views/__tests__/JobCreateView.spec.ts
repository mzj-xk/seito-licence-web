import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { ApiError } from '@/api/http'
import type { JobDetail, StaffSummary } from '@/types/job'
import type { ShopSummary } from '@/types/shop'
import JobCreateView from '../JobCreateView.vue'

vi.mock('@/api/shops', () => ({
  shopsApi: {
    list: vi.fn<() => Promise<ShopSummary[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    hardware: vi.fn<() => Promise<unknown>>(),
  },
}))
vi.mock('@/api/staff', () => ({
  staffApi: { list: vi.fn<() => Promise<StaffSummary[]>>() },
}))
vi.mock('@/api/jobs', () => ({
  jobsApi: {
    listToday: vi.fn<() => Promise<JobDetail[]>>(),
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
  },
}))
vi.mock('@/api/realtime', () => ({
  connectRealtime: vi.fn<() => { disconnect: () => void }>(() => ({
    disconnect: vi.fn<() => void>(),
  })),
}))

const createdJob: JobDetail = {
  jobId: 'J2026-1024',
  jobNo: '2612-01024',
  category: 'normal',
  shop: {
    shopCode: 'SH001',
    clientCode: 'C001',
    name: '稻香-尖沙咀店',
    address: null,
    contact: null,
    tel: null,
    region: 'HK',
    lat: 22.3,
    lng: 114.1,
  },
  client: { clientCode: 'C001', name: '稻香集團' },
  assignee: {
    staffId: 'S001',
    name: '陳大文',
    nameEn: 'Frankie Chan',
    position: '現場支援工程師',
    initials: 'FC',
  },
  problem: '收銀機黑屏',
  status: 'OPEN',
  myStatus: 'pending',
  updatedAt: '2026-12-15T02:00:00.000Z',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: null,
  bookingStartInMin: null,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
}

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      {
        path: '/jobs/new',
        name: 'job-create',
        component: { template: '<div />' },
      },
      {
        path: '/jobs/:jobId',
        name: 'job-detail',
        component: { template: '<div />' },
      },
    ],
  })
}

async function mountForm() {
  const router = createTestRouter()
  await router.push('/jobs/new')
  await router.isReady()

  const wrapper = mount(JobCreateView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })

  await flushPromises()

  return { wrapper, router }
}

async function fillRequiredFields(wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper']) {
  await wrapper.get('[data-testid="shop-select"]').setValue('SH001')
  await wrapper.get('[data-testid="staff-select"]').setValue('S001')
  await wrapper.get('[data-testid="problem-input"]').setValue('收銀機黑屏')
}

describe('JobCreateView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'

    vi.mocked(shopsApi.list).mockResolvedValue([
      {
        shopCode: 'SH001',
        clientCode: 'C001',
        clientName: '稻香集團',
        name: '稻香-尖沙咀店',
        nameEn: null,
        address: null,
        contact: null,
        tel: null,
        region: 'HK',
        maActive: true,
      },
    ])
    vi.mocked(staffApi.list).mockResolvedValue([
      {
        staffId: 'S001',
        name: '陳大文',
        nameEn: 'Frankie Chan',
        position: '現場支援工程師',
        initials: 'FC',
      },
    ])
  })

  it('必填项未填时提交按钮禁用', async () => {
    const { wrapper } = await mountForm()

    expect(wrapper.get('[data-testid="submit-job"]').attributes('disabled')).toBeDefined()
  })

  it('店铺与员工下拉从接口加载', async () => {
    const { wrapper } = await mountForm()

    expect(wrapper.get('[data-testid="shop-select"]').text()).toContain(
      '稻香-尖沙咀店',
    )
    expect(wrapper.get('[data-testid="staff-select"]').text()).toContain('陳大文')
  })

  it('填完必填项后提交，创建工单并跳转详情', async () => {
    vi.mocked(jobsApi.create).mockResolvedValue(createdJob)
    const { wrapper, router } = await mountForm()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(jobsApi.create).toHaveBeenCalledWith({
      shopCode: 'SH001',
      assigneeId: 'S001',
      problem: '收銀機黑屏',
      expectedArriveAt: undefined,
      maintenanceType: undefined,
      maintenanceNote: undefined,
      priority: 'NORMAL',
    })
    expect(router.currentRoute.value.name).toBe('job-detail')
    expect(router.currentRoute.value.params.jobId).toBe('J2026-1024')
  })

  it('创建失败时显示错误提示', async () => {
    vi.mocked(jobsApi.create).mockRejectedValue(new ApiError(404103, 'shop'))
    const { wrapper } = await mountForm()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[data-testid="form-error"]').exists()).toBe(true)
  })
})
