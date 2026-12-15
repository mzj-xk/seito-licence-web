import type { JobShop } from './job'

/** 客户（旧版 li_client）：POS 軟硬體服務的簽約對象 */
export interface ClientSummary extends JobShop {
  maActive: boolean
  deviceCount: number
}
