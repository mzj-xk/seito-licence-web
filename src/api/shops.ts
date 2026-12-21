import { http } from './http'
import type { ShopHardware } from '@/types/hardware'
import type { ServiceRecordType, ShopRecordSummary } from '@/types/record'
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

  /** PRD §4.5：门店维修记录（默认最近 10 条，可按 SR / RM 过滤） */
  async records(
    shopCode: string,
    type?: ServiceRecordType,
    limit = 10,
  ): Promise<ShopRecordSummary[]> {
    const data = await http.get<{ records: ShopRecordSummary[] }>(
      `/shops/${encodeURIComponent(shopCode)}/records`,
      { ...(type ? { type } : {}), limit },
    )
    return data.records
  },

  /** PRD §4.1：门店已登记硬件（分类、保养范围、型号、SN） */
  hardware(shopCode: string, limit?: number): Promise<ShopHardware> {
    return http.get<ShopHardware>(
      `/shops/${encodeURIComponent(shopCode)}/hardware`,
      limit ? { limit } : undefined,
    )
  },
}
