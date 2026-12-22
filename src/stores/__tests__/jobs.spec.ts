import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { jobsApi } from '@/api/jobs'
import { ApiError } from '@/api/http'
import type { JobDetail } from '@/types/job'
import { useJobStore } from '../jobs'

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
    reassign: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
  },
}))

const job: JobDetail = {
  jobId: '2612-01024',
  jobNo: '2612-01024',
  jobType: 'SC',
  actionType: 'ON',
  category: 'booked_today',
  shop: {
    shopCode: 'S20479',
    name: '稻香-尖沙咀店',
    address1: null,
    address2: null,
    address3: null,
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
  vi.mocked(jobsApi.listAll).mockResolvedValue({
    jobs,
    total: jobs.length,
    limit: 50,
    offset: 0,
  })
}

describe('useJobStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('loadAll 默认取全部状态第一页', async () => {
    mockList([job])
    const store = useJobStore()

    await store.loadAll()

    expect(jobsApi.listAll).toHaveBeenCalledWith({
      status: undefined,
      limit: 50,
      offset: 0,
    })
    expect(store.jobs).toHaveLength(1)
    expect(store.allTotal).toBe(1)
    expect(store.allStatus).toBe('ALL')
    expect(store.errorCode).toBeNull()
    expect(store.loading).toBe(false)
  })

  it('loadAll 支持状态与分页参数', async () => {
    mockList([job])
    const store = useJobStore()

    await store.loadAll('CLOSED', 3, 20)

    expect(jobsApi.listAll).toHaveBeenCalledWith({
      status: 'CLOSED',
      limit: 20,
      offset: 40,
    })
    expect(store.allStatus).toBe('CLOSED')
    expect(store.allPage).toBe(3)
    expect(store.allPageSize).toBe(20)
  })

  it('loadAll 失败时记录业务码', async () => {
    const store = useJobStore()
    vi.mocked(jobsApi.listAll).mockRejectedValue(new ApiError(500100, 'boom'))

    await store.loadAll()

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
    await store.loadAll()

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
    await store.loadAll()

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
    await store.loadAll()

    vi.mocked(jobsApi.updateStatus).mockResolvedValue({ ...job })

    await store.changeStatus(job.jobNo, 'OPEN')

    expect(store.jobs).toHaveLength(1)
  })

  it('loadHistory 默认已关闭', async () => {
    vi.mocked(jobsApi.listAll).mockResolvedValue({
      jobs: [{ ...job, status: 'CLOSED' }],
      total: 1,
      limit: 200,
      offset: 0,
    })
    const store = useJobStore()

    await store.loadHistory()

    expect(jobsApi.listAll).toHaveBeenCalledWith({
      status: 'CLOSED',
      limit: 200,
    })
    expect(store.historyStatus).toBe('CLOSED')
    expect(store.history).toHaveLength(1)
    expect(store.history[0]?.status).toBe('CLOSED')
    expect(store.historyErrorCode).toBeNull()
  })

  it('loadHistory 可切换到已完成', async () => {
    vi.mocked(jobsApi.listAll).mockResolvedValue({
      jobs: [{ ...job, status: 'FOLLOWING' }],
      total: 1,
      limit: 200,
      offset: 0,
    })
    const store = useJobStore()

    await store.loadHistory('FOLLOWING')

    expect(jobsApi.listAll).toHaveBeenCalledWith({
      status: 'FOLLOWING',
      limit: 200,
    })
    expect(store.historyStatus).toBe('FOLLOWING')
    expect(store.history[0]?.status).toBe('FOLLOWING')
  })

  it('loadHistory 失败时记录 errorCode', async () => {
    vi.mocked(jobsApi.listAll).mockRejectedValue(new ApiError(500100, 'boom'))
    const store = useJobStore()

    await store.loadHistory()

    expect(store.history).toEqual([])
    expect(store.historyErrorCode).toBe(500100)
  })
})
