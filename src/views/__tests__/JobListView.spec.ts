import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import type { JobDetail } from '@/types/job'
import JobListView from '../JobListView.vue'

vi.mock('@/api/jobs', () => ({
  jobsApi: {
    listAll: vi.fn<
      () => Promise<{
        jobs: JobDetail[]
        total: number
        limit: number
        offset: number
      }>
    >(),
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
  },
}))

const job: JobDetail = {
  jobId: '2612-01024',
  jobNo: '2612-01024',
  jobType: 'SC',
  actionType: 'ON',
  category: 'urgent',
  shop: {
    shopCode: 'S20479',
    name: '稻香-尖沙咀店',
    address1: '香港尖沙咀彌敦道63號',
    address2: null,
    address3: null,
    contact: '陳生',
    tel: '+852 2123 4567',
  },
  client: { clientCode: 'C001', name: '稻香集團' },
  assignee: {
    staffId: '0001018',
    name: '陳大文',
    nameEn: 'Frankie Chan',
    shortName: null,
    initials: 'FC',
    status: 'R',
  },
  problem: '收銀機無法開機',
  status: 'OPEN',
  myStatus: 'pending',
  priority: 'NORMAL',
  updatedAt: '2026-12-15T02:00:00.000Z',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: '2026-12-15T09:00:00.000Z',
  bookingStartInMin: 45,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
  createdById: '0001018',
  createdByName: 'Mike',
  departedAt: null,
  arrivedAt: null,
  arrivedLat: null,
  arrivedLng: null,
}

function mockListAll(jobs: JobDetail[], total = jobs.length): void {
  vi.mocked(jobsApi.listAll).mockResolvedValue({
    jobs,
    total,
    limit: 50,
    offset: 0,
  })
}

function mountList() {
  return mount(JobListView, {
    global: {
      plugins: [i18n],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('JobListView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('默认加载全部状态的工单并显示总数', async () => {
    mockListAll([job], 42)

    const wrapper = mountList()
    await flushPromises()

    expect(jobsApi.listAll).toHaveBeenCalledWith({
      status: undefined,
      limit: 50,
      offset: 0,
    })
    expect(wrapper.text()).toContain('共 42 張')
    expect(wrapper.get('[data-testid="job-2612-01024"]').text()).toContain('稻香-尖沙咀店')
  })

  it('没有预计到达时间时不显示该字段', async () => {
    mockListAll([{ ...job, expectedArriveAt: null }])

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="expected-arrive"]').exists()).toBe(false)
  })

  it('有预计到达时间时显示具体时间（不限分类）', async () => {
    mockListAll([{ ...job, category: 'normal' }])

    const wrapper = mountList()
    await flushPromises()

    const arrival = wrapper.get('[data-testid="expected-arrive"]')
    expect(arrival.text()).toContain('預計到達')
    expect(wrapper.get('[data-testid="expected-arrive-value"]').text()).not.toBe('')
  })

  it('状态开关切换后按状态重新拉取第一页', async () => {
    mockListAll([job])

    const wrapper = mountList()
    await flushPromises()

    const items = wrapper.findAll('.el-segmented__item')
    // 全部 / 开放中 / 已排期 / 跟进中 / 已关闭
    await items[4]!.find('input').setValue(true)
    await flushPromises()

    expect(jobsApi.listAll).toHaveBeenLastCalledWith({
      status: 'CLOSED',
      limit: 50,
      offset: 0,
    })
  })

  it('分页切换按 offset 拉取下一页', async () => {
    mockListAll([job], 120)

    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('.el-pagination .btn-next').trigger('click')
    await flushPromises()

    expect(jobsApi.listAll).toHaveBeenLastCalledWith({
      status: undefined,
      limit: 50,
      offset: 50,
    })
  })

  it('卡片内链接指向工单详情路由', async () => {
    mockListAll([job])

    const wrapper = mountList()
    await flushPromises()

    const link = wrapper.get('[data-testid="job-2612-01024"]').findComponent(RouterLinkStub)

    expect(link.props('to')).toEqual({
      name: 'job-detail',
      params: { jobId: '2612-01024' },
    })
  })

  it('按工单号或门店名称筛选当前列表', async () => {
    mockListAll([
      job,
      {
        ...job,
        jobId: '2612-01025',
        jobNo: '2612-01025',
        shop: { ...job.shop, shopCode: 'S93002', name: '海底捞天河店' },
      },
    ])

    const wrapper = mountList()
    await flushPromises()

    const input = wrapper.get('[data-testid="job-search"]')

    await input.setValue('海底捞')
    await flushPromises()
    expect(wrapper.find('[data-testid="job-2612-01024"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="job-2612-01025"]').exists()).toBe(true)

    await input.setValue('01024')
    await flushPromises()
    expect(wrapper.find('[data-testid="job-2612-01024"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="job-2612-01025"]').exists()).toBe(false)
  })

  it('筛选无结果时显示对应空态', async () => {
    mockListAll([job])

    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('[data-testid="job-search"]').setValue('不存在')
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('沒有符合的工單')
  })

  it('无工单时显示空态', async () => {
    mockListAll([])

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('暫無工單')
  })

  it('加载失败时显示错误态与重试按钮', async () => {
    vi.mocked(jobsApi.listAll).mockRejectedValue(new Error('network'))

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('重試')
  })
})
