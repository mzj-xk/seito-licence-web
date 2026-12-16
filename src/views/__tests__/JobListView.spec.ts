import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import type { JobDetail } from '@/types/job'
import JobListView from '../JobListView.vue'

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

const job: JobDetail = {
  jobId: 'J2026-1024',
  jobNo: '2612-01024',
  category: 'urgent',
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
    staffId: '1000001',
    name: '陳大文',
    nameEn: 'Frankie Chan',
    position: '現場支援工程師',
    initials: 'FC',
  },
  problem: '收銀機無法開機',
  status: 'OPEN',
  myStatus: 'pending',
  updatedAt: '2026-12-15T02:00:00.000Z',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: '2026-12-15T09:00:00.000Z',
  bookingStartInMin: 45,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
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

  it('渲染工单卡片：编号、店名、分类标签与负责人', async () => {
    vi.mocked(jobsApi.listToday).mockResolvedValue([job])

    const wrapper = mountList()
    await flushPromises()

    const card = wrapper.get('[data-testid="job-2612-01024"]')
    expect(card.text()).toContain('2612-01024')
    expect(card.text()).toContain('稻香-尖沙咀店')
    expect(card.text()).toContain('緊急')
    expect(card.get('[data-testid="job-assignee"]').text()).toBe(
      '負責人: 1000001 - 陳大文',
    )
  })

  it('只有绿卡/黄卡显示预约时间，其他卡保留标签但留空（PRD §3.1）', async () => {
    vi.mocked(jobsApi.listToday).mockResolvedValue([
      { ...job, jobId: 'J-1', jobNo: 'BOOKED', category: 'booked_today' },
      { ...job, jobId: 'J-2', jobNo: 'NOMA', category: 'no_ma' },
      { ...job, jobId: 'J-3', jobNo: 'URGENT', category: 'urgent' },
    ])

    const wrapper = mountList()
    await flushPromises()

    const bookedCard = wrapper.get('[data-testid="job-BOOKED"]')
    expect(bookedCard.get('[data-testid="expected-arrive"]').text()).toContain(
      '預計到達',
    )
    expect(
      bookedCard.find('[data-testid="expected-arrive-value"]').exists(),
    ).toBe(true)

    for (const jobNo of ['NOMA', 'URGENT']) {
      const card = wrapper.get(`[data-testid="job-${jobNo}"]`)
      expect(card.get('[data-testid="expected-arrive"]').text()).toContain(
        '預計到達',
      )
      expect(card.find('[data-testid="expected-arrive-value"]').exists()).toBe(
        false,
      )
    }
  })

  it('分类栏显示各分类数量，点击后只保留该分类', async () => {
    vi.mocked(jobsApi.listToday).mockResolvedValue([
      { ...job, jobId: 'J-1', jobNo: 'URGENT-1', category: 'urgent' },
      { ...job, jobId: 'J-2', jobNo: 'URGENT-2', category: 'urgent' },
      { ...job, jobId: 'J-3', jobNo: 'NORMAL-1', category: 'normal' },
    ])

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.get('[data-testid="category-chip-all"]').text()).toContain('3')
    expect(wrapper.get('[data-testid="category-chip-urgent"]').text()).toContain(
      '2',
    )

    await wrapper.get('[data-testid="category-chip-urgent"]').trigger('click')

    expect(wrapper.find('[data-testid="job-URGENT-1"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="job-URGENT-2"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="job-NORMAL-1"]').exists()).toBe(false)

    await wrapper.get('[data-testid="category-chip-all"]').trigger('click')
    expect(wrapper.find('[data-testid="job-NORMAL-1"]').exists()).toBe(true)
  })

  it('选中分类无数据时显示该分类空态', async () => {
    vi.mocked(jobsApi.listToday).mockResolvedValue([
      { ...job, jobId: 'J-1', jobNo: 'URGENT-1', category: 'urgent' },
    ])

    const wrapper = mountList()
    await flushPromises()

    await wrapper.get('[data-testid="category-chip-no_ma"]').trigger('click')

    expect(wrapper.find('[data-testid="empty-category"]').exists()).toBe(true)
  })

  it('卡片内链接指向工单详情路由（整卡可点）', async () => {
    vi.mocked(jobsApi.listToday).mockResolvedValue([job])

    const wrapper = mountList()
    await flushPromises()

    const link = wrapper
      .get('[data-testid="job-2612-01024"]')
      .findComponent(RouterLinkStub)

    expect(link.props('to')).toEqual({
      name: 'job-detail',
      params: { jobId: 'J2026-1024' },
    })
  })

  it('无工单时显示空态', async () => {
    vi.mocked(jobsApi.listToday).mockResolvedValue([])

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('暫無待處理工單')
  })

  it('加载失败时显示错误态与重试按钮', async () => {
    vi.mocked(jobsApi.listToday).mockRejectedValue(new Error('network'))

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('重試')
  })
})
