import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import type { JobDetail } from '@/types/job'
import JobHistoryView from '../JobHistoryView.vue'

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
  },
}))

const baseJob: JobDetail = {
  jobId: '2612-90002',
  jobNo: '2612-90002',
  jobType: 'SC',
  actionType: 'ON',
  category: 'normal',
  shop: {
    shopCode: 'SH002',
    name: '稻香-旺角店',
    address1: null,
    address2: null,
    address3: null,
    contact: null,
    tel: null,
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
  problem: '廚房印機漏紙',
  status: 'CLOSED',
  myStatus: 'completed',
  priority: 'NORMAL',
  updatedAt: '2026-12-16T09:00:00.000Z',
  createdAt: '2026-12-16T08:00:00.000Z',
  expectedArriveAt: null,
  bookingStartInMin: null,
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

function mountHistory() {
  return mount(JobHistoryView, {
    global: {
      plugins: [i18n],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('JobHistoryView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
  })

  it('默认加载已关闭工单', async () => {
    vi.mocked(jobsApi.listAll).mockResolvedValue({
      jobs: [baseJob],
      total: 1,
      limit: 200,
      offset: 0,
    })

    const wrapper = mountHistory()
    await flushPromises()

    expect(jobsApi.listAll).toHaveBeenCalledWith({
      status: 'CLOSED',
      limit: 200,
    })
    expect(wrapper.get('[data-testid="history-table"]').text()).toContain(
      '2612-90002',
    )
  })

  it('切到「跟進中」会按 FINISHED 重新拉取', async () => {
    vi.mocked(jobsApi.listAll)
      .mockResolvedValueOnce({
        jobs: [baseJob],
        total: 1,
        limit: 200,
        offset: 0,
      })
      .mockResolvedValueOnce({
        jobs: [{ ...baseJob, status: 'FOLLOWING' }],
        total: 1,
        limit: 200,
        offset: 0,
      })

    const wrapper = mountHistory()
    await flushPromises()

    const items = wrapper.findAll('.el-segmented__item')
    expect(items).toHaveLength(2)

    await items[1]!.find('input').setValue(true)
    await flushPromises()

    expect(jobsApi.listAll).toHaveBeenLastCalledWith({
      status: 'FOLLOWING',
      limit: 200,
    })
    expect(wrapper.get('[data-testid="history-table"]').text()).toContain(
      '跟進中',
    )
  })
})
