import { http } from './http'
import type {
  CreateJobPayload,
  HistoryJobStatus,
  JobDetail,
  JobStatus,
  UpdateJobPayload,
} from '@/types/job'

export interface JobListParams {
  status?: JobStatus
  limit?: number
}

export interface JobListResult {
  jobs: JobDetail[]
  total: number
}

export interface JobPageParams {
  status?: JobStatus
  limit?: number
  offset?: number
}

export interface JobPageResult extends JobListResult {
  limit: number
  offset: number
}

/**
 * 工单接口。
 *
 * ⚠️ `create` / `reassign` / `updateStatus` 只给 Web 调试端使用，App 端不得调用；
 * 后端也不会为这些操作推送 WebSocket 事件。
 */
export const jobsApi = {
  list(params: JobListParams = {}): Promise<JobListResult> {
    return http.get<JobListResult>('/jobs', { ...params })
  },

  /** 全部工单（Web 调试端专用）：不按工号过滤，支持状态与分页 */
  listAll(params: JobPageParams = {}): Promise<JobPageResult> {
    return http.get<JobPageResult>('/jobs/all', { ...params })
  },

  get(jobNo: string): Promise<JobDetail> {
    return http.get<JobDetail>(`/jobs/${encodeURIComponent(jobNo)}`)
  },

  /** 新建工单（Web 调试端专用） */
  create(payload: CreateJobPayload): Promise<JobDetail> {
    return http.post<JobDetail>('/jobs', payload)
  },

  /** 修改工单内容（Web 调试端专用） */
  update(jobNo: string, payload: UpdateJobPayload): Promise<JobDetail> {
    return http.patch<JobDetail>(`/jobs/${encodeURIComponent(jobNo)}`, payload)
  },

  /** 改派负责人（Web 调试端专用） */
  reassign(jobNo: string, assigneeId: string): Promise<JobDetail> {
    return http.patch<JobDetail>(
      `/jobs/${encodeURIComponent(jobNo)}/assignee`,
      { assigneeId },
    )
  },

  /** 修改工单状态（Web 调试端专用） */
  updateStatus(jobNo: string, status: JobStatus): Promise<JobDetail> {
    return http.patch<JobDetail>(
      `/jobs/${encodeURIComponent(jobNo)}/status`,
      { status },
    )
  },

  async listHistory(status: HistoryJobStatus): Promise<JobDetail[]> {
    const data = await this.list({ status, limit: 200 })
    return data.jobs
  },
}
