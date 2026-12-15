import { http } from './http'
import type { StaffSummary } from '@/types/job'

export const staffApi = {
  async list(): Promise<StaffSummary[]> {
    const data = await http.get<{ staff: StaffSummary[] }>('/staff')
    return data.staff
  },
}
