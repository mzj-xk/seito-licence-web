import { http } from './http'
import type { ShopLocationRow } from '@/types/shop'

export const shopLocationsApi = {
  /** 门店坐标缓存全表（只读，不触发 geocode） */
  async list(): Promise<ShopLocationRow[]> {
    const data = await http.get<{ locations: ShopLocationRow[] }>(
      '/shop-locations',
    )
    return data.locations
  },
}
