import { http } from './http'
import type {
  CreateJobPayload,
  HistoryJobStatus,
  JobDetail,
  JobStatus,
  JobType,
  UpdateJobPayload,
} from '@/types/job'

export interface JobListParams {
  status?: JobStatus
  type?: JobType
  /** 只看 HKT 当天创建的工单 */
  today?: boolean
  kw?: string
  limit?: number
  offset?: number
}

export interface JobListResult {
  jobs: JobDetail[]
  total: number
}

export const jobsApi = {
  /** 管理端通用列表：默认 OPEN（含重新打开的单），可筛选「仅今日」 */
  list(params: JobListParams = {}): Promise<JobListResult> {
    return http.get<JobListResult>('/jobs', { ...params })
  },

  /** 历史工单：默认已取消，`status: 'COMPLETED'` 可看已完成 */
  async listHistory(params?: {
    status?: HistoryJobStatus
    kw?: string
    limit?: number
  }): Promise<JobDetail[]> {
    const data = await http.get<{ jobs: JobDetail[] }>('/jobs/history', params)
    return data.jobs
  },

  get(jobId: string): Promise<JobDetail> {
    return http.get<JobDetail>(`/jobs/${encodeURIComponent(jobId)}`)
  },

  create(payload: CreateJobPayload): Promise<JobDetail> {
    return http.post<JobDetail>('/jobs', payload)
  },

  update(jobId: string, payload: UpdateJobPayload): Promise<JobDetail> {
    return http.patch<JobDetail>(`/jobs/${encodeURIComponent(jobId)}`, payload)
  },

  updateStatus(jobId: string, status: JobStatus): Promise<JobDetail> {
    return http.patch<JobDetail>(`/jobs/${encodeURIComponent(jobId)}/status`, {
      status,
    })
  },
}
