import { http } from './http'
import type { ServiceRecordDetail } from '@/types/record'

export const recordsApi = {
  /** 维修单只读详情（PRD §4.3 / §6.5） */
  get(srNo: string): Promise<ServiceRecordDetail> {
    return http.get<ServiceRecordDetail>(`/records/${encodeURIComponent(srNo)}`)
  },
}
