import type { JobShop } from './job'

/** 客户（旧版 li_client）：POS 軟硬體服務的簽約對象 */
export interface ClientSummary extends JobShop {
  maActive: boolean
  deviceCount: number
}

/** 遠程支援資料（旧版 li_client 的 remote_* 字段） */
export interface ClientRemoteInfo {
  broadbandCompany: string | null
  broadbandExpiry: string | null
  fixedIp: boolean
  currentIp: string | null
  method1: string | null
  port1: number | null
  method2: string | null
  port2: number | null
  contact: string | null
  remark: string | null
  updatedAt: string | null
}

/** 客户资料页（基本資料 / 保養 / 硬件 / 遠程資料） */
export interface ClientDetail extends ClientSummary {
  nameEn: string | null
  company: string | null
  chainCode: string | null
  fax: string | null
  email: string | null
  warrantyStart: string | null
  warrantyEnd: string | null
  remote: ClientRemoteInfo
  createdAt: string
  updatedAt: string
}
