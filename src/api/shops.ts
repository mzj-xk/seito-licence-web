import { http } from './http'
import type { ShopSummary } from '@/types/job'

export const shopsApi = {
  async list(keyword?: string): Promise<ShopSummary[]> {
    const data = await http.get<{ shops: ShopSummary[] }>(
      '/shops',
      keyword ? { kw: keyword } : undefined,
    )
    return data.shops
  },
}
