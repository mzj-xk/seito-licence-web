import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import { ApiError } from '@/api/http'
import type { JobDetail } from '@/types/job'
import JobDetailView from '../JobDetailView.vue'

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

const openJob: JobDetail = {
  jobId: 'J2026-1001',
  jobNo: '2612-01001',
  category: 'booked_today',
  shop: {
    shopCode: 'SH001',
    clientCode: 'C001',
    name: '稻香-尖沙咀店',
    address: '香港尖沙咀彌敦道63號',
    contact: '陳生',
    tel: '+852 2123 4567',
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
  problem: '收銀機無法開機',
  status: 'OPEN',
  myStatus: 'pending',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: '2026-12-15T09:00:00.000Z',
  bookingStartInMin: 45,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
}

async function mountDetail(job: JobDetail) {
  vi.mocked(jobsApi.get).mockResolvedValue(job)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      {
        path: '/jobs/:jobId',
        name: 'job-detail',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(`/jobs/${job.jobId}`)
  await router.isReady()

  const wrapper = mount(JobDetailView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return { wrapper, router }
}

describe('JobDetailView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('展示状态，操作收在「更多操作」菜单里', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('開放中')
    expect(wrapper.find('[data-testid="job-actions-trigger"]').exists()).toBe(
      true,
    )
    expect(wrapper.find('[data-testid="complete-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="cancel-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
  })

  it('点「标记完成」先弹确认框，未确认前不调用接口', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="complete-job"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="confirm-text"]').text()).toContain('已完成')
    expect(jobsApi.updateStatus).not.toHaveBeenCalled()
  })

  it('确认后调用接口并更新状态与菜单项', async () => {
    vi.mocked(jobsApi.updateStatus).mockResolvedValue({
      ...openJob,
      status: 'COMPLETED',
      myStatus: 'completed',
    })

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="complete-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(jobsApi.updateStatus).toHaveBeenCalledWith('J2026-1001', 'COMPLETED')
    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('已完成')
    expect(wrapper.find('[data-testid="complete-job"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(true)
  })

  it('确认框点「取消」不调用接口、状态不变', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="cancel-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-cancel"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
    expect(jobsApi.updateStatus).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('開放中')
  })

  it('已完成工单只提供重新开启', async () => {
    const { wrapper } = await mountDetail({ ...openJob, status: 'COMPLETED' })

    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('已完成')
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="complete-job"]').exists()).toBe(false)
  })

  it('状态变更失败时展示错误提示', async () => {
    vi.mocked(jobsApi.updateStatus).mockRejectedValue(
      new ApiError(403102, 'invalid transition'),
    )

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="cancel-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="action-error"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('目前工單狀態不允許此操作')
  })
})
