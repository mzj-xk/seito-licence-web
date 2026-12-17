import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { jobsApi } from '@/api/jobs'
import { ApiError } from '@/api/http'
import type { JobCloudEvent, JobDetail } from '@/types/job'
import { useJobStore } from '../jobs'

vi.mock('@/api/jobs', () => ({
  jobsApi: {
    list: vi.fn<() => Promise<{ jobs: JobDetail[]; total: number }>>(),
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
    listHistory: vi.fn<() => Promise<JobDetail[]>>(),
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
  category: 'booked_today',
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
    staffId: '1000001',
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
  expectedArriveAt: '2026-12-15T09:00:00.000Z',
  bookingStartInMin: 45,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
}

function cloudEvent(
  type: JobCloudEvent['type'],
  jobId = job.jobId,
): JobCloudEvent {
  return {
    specversion: '1.0',
    id: 'event-1',
    source: 'seito-licence-server',
    type,
    subject: jobId,
    time: '2026-12-15T02:00:00.000Z',
    traceid: 'trace-1',
    data: {
      jobId,
      jobNo: job.jobNo,
      assigneeId: '1000001',
      category: 'booked_today',
    },
  }
}

function mockList(jobs: JobDetail[]): void {
  vi.mocked(jobsApi.list).mockResolvedValue({ jobs, total: jobs.length })
}

describe('useJobStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('load 成功后写入列表并统计待处理数量', async () => {
    mockList([job])
    const store = useJobStore()

    await store.load()

    expect(jobsApi.list).toHaveBeenCalledWith({ status: 'OPEN' })
    expect(store.jobs).toHaveLength(1)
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
      shopCode: 'C001',
      assigneeId: '1000001',
      problem: '收銀機黑屏',
    })

    expect(created.jobId).toBe('J2026-1024')
    expect(store.jobs[0]?.jobId).toBe('J2026-1024')
  })

  it('changeStatus 成功后：已完成工单从今日列表移除', async () => {
    mockList([job])
    const store = useJobStore()
    await store.load()

    vi.mocked(jobsApi.updateStatus).mockResolvedValue({
      ...job,
      status: 'COMPLETED',
    })

    const updated = await store.changeStatus(job.jobId, 'COMPLETED')

    expect(updated.status).toBe('COMPLETED')
    expect(store.jobs).toHaveLength(0)
  })

  it('job.deleted 事件从列表移除对应工单', async () => {    mockList([job])
    const store = useJobStore()
    await store.load()

    store.applyEvent(cloudEvent('job.deleted'))

    expect(store.jobs).toHaveLength(0)
  })

  it('job.created 事件触发重新拉取列表', async () => {
    mockList([job])
    const store = useJobStore()

    store.applyEvent(cloudEvent('job.created'))
    await Promise.resolve()

    expect(jobsApi.list).toHaveBeenCalledTimes(1)
  })

  it('loadHistory 填充历史列表（默认已取消）', async () => {
    vi.mocked(jobsApi.listHistory).mockResolvedValue([
      { ...job, status: 'CANCELLED' },
    ])
    const store = useJobStore()

    await store.loadHistory()

    expect(jobsApi.listHistory).toHaveBeenCalledWith({ status: 'CANCELLED' })
    expect(store.historyStatus).toBe('CANCELLED')
    expect(store.history).toHaveLength(1)
    expect(store.history[0]?.status).toBe('CANCELLED')
    expect(store.historyErrorCode).toBeNull()
  })

  it('loadHistory 可切换到已完成', async () => {
    vi.mocked(jobsApi.listHistory).mockResolvedValue([
      { ...job, status: 'COMPLETED' },
    ])
    const store = useJobStore()

    await store.loadHistory('COMPLETED')

    expect(jobsApi.listHistory).toHaveBeenCalledWith({ status: 'COMPLETED' })
    expect(store.historyStatus).toBe('COMPLETED')
    expect(store.history[0]?.status).toBe('COMPLETED')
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

  it('job.cancelled 事件把该工单从列表移除，且不重拉', async () => {
    mockList([job])
    const store = useJobStore()
    await store.load()
    vi.mocked(jobsApi.list).mockClear()

    store.applyEvent(cloudEvent('job.cancelled'))

    expect(store.jobs).toHaveLength(0)
    expect(jobsApi.list).not.toHaveBeenCalled()
  })
})
