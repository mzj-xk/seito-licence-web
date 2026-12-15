import { http } from './http'
import type { ClientDetail, ClientSummary } from '@/types/client'
import type { ClientHardware } from '@/types/hardware'

export const clientsApi = {
  async list(keyword?: string): Promise<ClientSummary[]> {
    const data = await http.get<{ clients: ClientSummary[] }>(
      '/clients',
      keyword ? { kw: keyword } : undefined,
    )
    return data.clients
  },

  /** 客户资料页：基本資料 + 保養 + 遠程支援 */
  get(clientCode: string): Promise<ClientDetail> {
    return http.get<ClientDetail>(`/clients/${encodeURIComponent(clientCode)}`)
  },

  /** PRD §4.1：客戶已登記硬體（分類、保養範圍、型號、SN） */
  listHardware(clientCode: string, limit?: number): Promise<ClientHardware> {
    return http.get<ClientHardware>(
      `/clients/${encodeURIComponent(clientCode)}/hardware`,
      limit ? { limit } : undefined,
    )
  },
}
