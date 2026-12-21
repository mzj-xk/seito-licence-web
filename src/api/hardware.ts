import { http } from './http'
import type { HardwareDetail } from '@/types/hardware'

export interface HardwareDetailParams {
  /** all = 全部维修记录；不传默认 5 条 */
  limit?: 'all' | number
  /** true 时同时返回该型号的合用零件 */
  includeParts?: boolean
}

export const hardwareApi = {
  /** 扫 SN 查设备；默认 5 条记录，Web 详情页用 limit=all */
  detail(sn: string, params: HardwareDetailParams = {}): Promise<HardwareDetail> {
    const query: Record<string, unknown> = {}

    if (params.limit !== undefined) query.limit = params.limit
    if (params.includeParts) query.includeParts = 'true'

    return http.get<HardwareDetail>(
      `/hardware/${encodeURIComponent(sn)}`,
      Object.keys(query).length ? query : undefined,
    )
  },
}
