import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { jobsApi } from '@/api/jobs'
import { ApiError } from '@/api/http'
import type { JobDetail } from '@/types/job'
import { useJobStore } from '../jobs'

vi.mock('@/api/jobs', () => ({
  jobsApi: {
    list: vi.fn<() => Promise<{ jobs: JobDetail[]; total: number }>>(),
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    reassign: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
    listHistory: vi.fn<() => Promise<JobDetail[]>>(),
  },
}))

const job: JobDetail = {
  jobId: '2612-01024',
  jobNo: '2612-01024',
  jobType: 'SC',
  category: 'booked_today',
  shop: {
    shopCode: 'S20479',
    name: '稻香-尖沙咀店',
    address: null,
    contact: null,
    tel: null,
  },
  client: { clientCode: 'C92002', name: '稻香集團' },
  assignee: {
    staffId: '0001018',
    name: 'Mike',
    nameEn: 'Frankie Chan',
    shortName: null,
    initials: 'FC',
    status: 'R',
  },
  problem: '收銀機黑屏',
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

function mockList(jobs: JobDetail[]): void {
  vi.mocked(jobsApi.list).mockResolvedValue({ jobs, total: jobs.length })
}

describe('useJobStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('load 成功后写入列表、总数与待处理数量', async () => {
    mockList([job])
    const store = useJobStore()

    await store.load()

    expect(jobsApi.list).toHaveBeenCalledWith({ status: 'OPEN', limit: 200 })
    expect(store.jobs).toHaveLength(1)
    expect(store.total).toBe(1)
    expect(store.pendingCount).toBe(1)
    expect(store.errorCode).toBeNull()
    expect(store.loading).toBe(false)
  })

  it('load 失败时记录业务码且不清空旧数据', async () => {
    const store = useJobStore()
    vi.mocked(jobsApi.list).mockRejectedValue(new ApiError(500100, 'boom'))

    await store.load()

    expect(store.errorCode).toBe(500100)
    expect(store.jobs).toHaveLength(0)
  })

  it('create 成功后把新工单插到列表顶部', async () => {
    vi.mocked(jobsApi.create).mockResolvedValue(job)
    const store = useJobStore()

    const created = await store.create({
      clientCode: 'S20479',
      problem: '收銀機黑屏',
    })

    expect(created.jobId).toBe('2612-01024')
    expect(store.jobs[0]?.jobId).toBe('2612-01024')
  })

  it('reassign 用 jobNo 调接口并更新本地负责人', async () => {
    mockList([job])
    const store = useJobStore()
    await store.load()

    vi.mocked(jobsApi.reassign).mockResolvedValue({
      ...job,
      assignee: { ...job.assignee, staffId: '0001234', name: 'Zoey' },
    })

    const updated = await store.reassign(job.jobNo, '0001234')

    expect(jobsApi.reassign).toHaveBeenCalledWith('2612-01024', '0001234')
    expect(updated.assignee.staffId).toBe('0001234')
    expect(store.jobs[0]?.assignee.staffId).toBe('0001234')
  })

  it('changeStatus 关闭后从开放列表移除', async () => {
    mockList([job])
    const store = useJobStore()
    await store.load()

    vi.mocked(jobsApi.updateStatus).mockResolvedValue({
      ...job,
      status: 'CLOSED',
      myStatus: 'completed',
    })

    const updated = await store.changeStatus(job.jobNo, 'CLOSED')

    expect(updated.status).toBe('CLOSED')
    expect(store.jobs).toHaveLength(0)
  })

  it('重开后把工单放回列表', async () => {
    mockList([job])
    const store = useJobStore()
    await store.load()

    vi.mocked(jobsApi.updateStatus).mockResolvedValue({ ...job })

    await store.changeStatus(job.jobNo, 'OPEN')

    expect(store.jobs).toHaveLength(1)
  })

  it('loadHistory 默认已关闭', async () => {
    vi.mocked(jobsApi.listHistory).mockResolvedValue([
      { ...job, status: 'CLOSED' },
    ])
    const store = useJobStore()

    await store.loadHistory()

    expect(jobsApi.listHistory).toHaveBeenCalledWith('CLOSED')
    expect(store.historyStatus).toBe('CLOSED')
    expect(store.history).toHaveLength(1)
    expect(store.history[0]?.status).toBe('CLOSED')
    expect(store.historyErrorCode).toBeNull()
  })

  it('loadHistory 可切换到已完成', async () => {
    vi.mocked(jobsApi.listHistory).mockResolvedValue([
      { ...job, status: 'FINISHED' },
    ])
    const store = useJobStore()

    await store.loadHistory('FINISHED')

    expect(jobsApi.listHistory).toHaveBeenCalledWith('FINISHED')
    expect(store.historyStatus).toBe('FINISHED')
    expect(store.history[0]?.status).toBe('FINISHED')
  })

  it('loadHistory 失败时记录 errorCode', async () => {
    vi.mocked(jobsApi.listHistory).mockRejectedValue(
      new ApiError(500100, 'boom'),
    )
    const store = useJobStore()

    await store.loadHistory()

    expect(store.history).toEqual([])
    expect(store.historyErrorCode).toBe(500100)
  })
})
