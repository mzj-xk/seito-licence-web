import { http } from './http'
import type {
  CreateJobPayload,
  JobDetail,
  JobStatus,
  UpdateJobPayload,
} from '@/types/job'

export const jobsApi = {
  async listToday(staffId?: string): Promise<JobDetail[]> {
    const data = await http.get<{ jobs: JobDetail[] }>(
      '/jobs/today',
      staffId ? { staffId } : undefined,
    )
    return data.jobs
  },

  /** 历史工单：默认已取消，`status: 'COMPLETED'` 可看已完成 */
  async listHistory(params?: {
    status?: 'CANCELLED' | 'COMPLETED'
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
