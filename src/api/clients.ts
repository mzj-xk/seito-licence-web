import { http } from './http'
import type { ClientSummary } from '@/types/client'
import type { ClientHardware } from '@/types/hardware'

export const clientsApi = {
  async list(keyword?: string): Promise<ClientSummary[]> {
    const data = await http.get<{ clients: ClientSummary[] }>(
      '/clients',
      keyword ? { kw: keyword } : undefined,
    )
    return data.clients
  },

  /** PRD §4.1：客戶已登記硬體（分類、保養範圍、型號、SN） */
  listHardware(clientCode: string, limit?: number): Promise<ClientHardware> {
    return http.get<ClientHardware>(
      `/clients/${encodeURIComponent(clientCode)}/hardware`,
      limit ? { limit } : undefined,
    )
  },
}
