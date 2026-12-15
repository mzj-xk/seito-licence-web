import { http } from './http'
import type { ShopHardware } from '@/types/hardware'
import type { ShopDetail, ShopSummary } from '@/types/shop'

export const shopsApi = {
  async list(keyword?: string): Promise<ShopSummary[]> {
    const data = await http.get<{ shops: ShopSummary[] }>(
      '/shops',
      keyword ? { kw: keyword } : undefined,
    )
    return data.shops
  },

  /** 门店资料：地址、联系人、远程支援 */
  get(shopCode: string): Promise<ShopDetail> {
    return http.get<ShopDetail>(`/shops/${encodeURIComponent(shopCode)}`)
  },

  /** PRD §4.1：门店已登记硬件（分类、保养范围、型号、SN） */
  hardware(shopCode: string, limit?: number): Promise<ShopHardware> {
    return http.get<ShopHardware>(
      `/shops/${encodeURIComponent(shopCode)}/hardware`,
      limit ? { limit } : undefined,
    )
  },
}
