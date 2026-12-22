import { ref } from 'vue'
import { defineStore } from 'pinia'
import { jobsApi } from '@/api/jobs'
import { errorCodeOf } from '@/api/http'
import type {
  CreateJobPayload,
  HistoryJobStatus,
  JobDetail,
  JobStatus,
  UpdateJobPayload,
} from '@/types/job'

/**
 * 工单状态：写操作只在 Web 调试端使用，后端不推送工单事件，
 * 所以列表刷新完全依赖显式 `load()`（页面挂载 / 操作成功后）。
 */
export const useJobStore = defineStore('jobs', () => {
  const jobs = ref<JobDetail[]>([])
  const allTotal = ref(0)
  const allStatus = ref<JobStatus | 'ALL'>('ALL')
  const allPage = ref(1)
  const allPageSize = ref(50)
  const loading = ref(false)
  const errorCode = ref<number | null>(null)

  const history = ref<JobDetail[]>([])
  const historyLoading = ref(false)
  const historyErrorCode = ref<number | null>(null)
  const historyStatus = ref<HistoryJobStatus>('CLOSED')

  /** 全部工单（Web 调试端）：状态筛选 + 分页 */
  async function loadAll(
    status: JobStatus | 'ALL' = allStatus.value,
    page: number = allPage.value,
    pageSize: number = allPageSize.value,
  ): Promise<void> {
    loading.value = true
    errorCode.value = null

    try {
      const data = await jobsApi.listAll({
        status: status === 'ALL' ? undefined : status,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      })
      jobs.value = data.jobs
      allTotal.value = data.total
      allStatus.value = status
      allPage.value = page
      allPageSize.value = pageSize
    } catch (error) {
      // 0 表示非业务错误（网络/未知），视图统一按错误态处理
      errorCode.value = errorCodeOf(error) ?? 0
    } finally {
      loading.value = false
    }
  }

  async function loadHistory(
    status: HistoryJobStatus = historyStatus.value,
  ): Promise<void> {
    historyStatus.value = status
    historyLoading.value = true
    historyErrorCode.value = null

    try {
      const data = await jobsApi.listAll({ status, limit: 200 })
      history.value = data.jobs
    } catch (error) {
      historyErrorCode.value = errorCodeOf(error) ?? 0
    } finally {
      historyLoading.value = false
    }
  }

  async function create(payload: CreateJobPayload): Promise<JobDetail> {
    const job = await jobsApi.create(payload)
    upsert(job)
    return job
  }

  async function update(
    jobNo: string,
    payload: UpdateJobPayload,
  ): Promise<JobDetail> {
    const job = await jobsApi.update(jobNo, payload)
    upsert(job)
    return job
  }

  async function reassign(jobNo: string, assigneeId: string): Promise<JobDetail> {
    const job = await jobsApi.reassign(jobNo, assigneeId)
    upsert(job)
    return job
  }

  async function changeStatus(
    jobNo: string,
    status: JobStatus,
  ): Promise<JobDetail> {
    const job = await jobsApi.updateStatus(jobNo, status)

    // 列表只展示 OPEN，其它状态直接移除
    if (job.status === 'OPEN') {
      upsert(job)
    } else {
      remove(job.jobId)
    }

    return job
  }

  function upsert(job: JobDetail): void {
    const index = jobs.value.findIndex((item) => item.jobId === job.jobId)

    if (index >= 0) {
      jobs.value[index] = job
    } else {
      jobs.value.unshift(job)
    }
  }

  function remove(jobId: string): void {
    jobs.value = jobs.value.filter((job) => job.jobId !== jobId)
  }

  return {
    jobs,
    allTotal,
    allStatus,
    allPage,
    allPageSize,
    loading,
    errorCode,
    history,
    historyLoading,
    historyErrorCode,
    historyStatus,
    loadAll,
    loadHistory,
    create,
    update,
    reassign,
    changeStatus,
    upsert,
    remove,
  }
})
