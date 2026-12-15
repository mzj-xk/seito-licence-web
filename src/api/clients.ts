import { http } from './http'
import type { ClientDetail, ClientSummary } from '@/types/client'
import type { ShopSummary } from '@/types/shop'

export const clientsApi = {
  async list(keyword?: string): Promise<ClientSummary[]> {
    const data = await http.get<{ clients: ClientSummary[] }>(
      '/clients',
      keyword ? { kw: keyword } : undefined,
    )
    return data.clients
  },

  /** 客户资料：合约、账单名、连锁 */
  get(clientCode: string): Promise<ClientDetail> {
    return http.get<ClientDetail>(`/clients/${encodeURIComponent(clientCode)}`)
  },

  /** 客户名下门店 */
  async shops(clientCode: string): Promise<ShopSummary[]> {
    const data = await http.get<{ shops: ShopSummary[] }>(
      `/clients/${encodeURIComponent(clientCode)}/shops`,
    )
    return data.shops
  },
}
