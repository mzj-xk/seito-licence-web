import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { jobsApi } from '@/api/jobs'
import { errorCodeOf } from '@/api/http'
import { connectRealtime, type RealtimeConnection } from '@/api/realtime'
import { useAuthStore } from '@/stores/auth'
import type {
  CreateJobPayload,
  UpdateJobPayload,
  HistoryJobStatus,
  JobCloudEvent,
  JobDetail,
  JobStatus,
} from '@/types/job'

export const useJobStore = defineStore('jobs', () => {
  const jobs = ref<JobDetail[]>([])
  const loading = ref(false)
  const errorCode = ref<number | null>(null)
  const connected = ref(false)

  const history = ref<JobDetail[]>([])
  const historyLoading = ref(false)
  const historyErrorCode = ref<number | null>(null)
  const historyStatus = ref<HistoryJobStatus>('CANCELLED')

  let connection: RealtimeConnection | null = null
  let wasConnected = false

  const pendingCount = computed(
    () => jobs.value.filter((job) => job.myStatus !== 'completed').length,
  )

  async function load(): Promise<void> {
    loading.value = true
    errorCode.value = null

    try {
      const data = await jobsApi.list({ status: 'OPEN' })
      jobs.value = data.jobs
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
      history.value = await jobsApi.listHistory({ status })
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
    jobId: string,
    payload: UpdateJobPayload,
  ): Promise<JobDetail> {
    const job = await jobsApi.update(jobId, payload)
    if (job.status === 'OPEN') {
      upsert(job)
    } else {
      remove(job.jobId)
    }
    return job
  }

  async function changeStatus(
    jobId: string,
    status: JobStatus,
  ): Promise<JobDetail> {
    const job = await jobsApi.updateStatus(jobId, status)

    // 列表只展示 OPEN，其它状态直接移除，避免留在「今日工单」里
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

  function applyEvent(event: JobCloudEvent): void {
    // 取消 / 完成 / 删除：该单不再属于「今日工单」，本地直接移除
    if (
      event.type === 'job.cancelled' ||
      event.type === 'job.completed' ||
      event.type === 'job.deleted'
    ) {
      remove(event.data.jobId)
      return
    }

    // created / updated / reopened / reassigned：事件只带结构化字段，重拉保证分类与排序正确
    void load()
  }

  function connect(): void {
    if (connection) {
      return
    }

    connection = connectRealtime(
      import.meta.env.VITE_WS_URL,
      {
        onEvent: applyEvent,
        onStatusChange: (isConnected) => {
          connected.value = isConnected

          if (isConnected && wasConnected) {
            void load()
          }

          wasConnected = isConnected
        },
      },
      useAuthStore().token,
    )
  }

  function disconnect(): void {
    connection?.disconnect()
    connection = null
    connected.value = false
    wasConnected = false
  }

  return {
    jobs,
    loading,
    errorCode,
    connected,
    pendingCount,
    history,
    historyLoading,
    historyErrorCode,
    historyStatus,
    load,
    loadHistory,
    create,
    update,
    changeStatus,
    upsert,
    remove,
    applyEvent,
    connect,
    disconnect,
  }
})
