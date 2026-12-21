/** 旧库维修单：SR 现场 / RM 遥控 */
export type ServiceRecordType = 'SR' | 'RM'

/** 门店维修记录列表项（PRD §4.5） */
export interface ShopRecordSummary {
  srNo: string
  type: ServiceRecordType
  repairedAt: string | null
  arrivedAt: string | null
  departedAt: string | null
  jobNo: string | null
  staffId: string | null
  deviceCount: number
  problem: string | null
  problemSet: string | null
  problemCause: string | null
  remark: string | null
}

/** 维修单里的一台设备（PRD §4.3 的 5 个只读字段） */
export interface RecordDevice {
  sn: string
  modelCode: string | null
  modelNameZh: string | null
  modelNameEn: string | null
  problem: string | null
  problemSet: string | null
  problemCause: string | null
  solution: string | null
  remark: string | null
}

/** 维修单只读详情（PRD §4.3 / §6.5） */
export interface ServiceRecordDetail {
  srNo: string
  type: ServiceRecordType
  jobNo: string | null
  shopCode: string
  shopName: string | null
  clientCode: string
  clientName: string | null
  staffId: string | null
  repairedAt: string | null
  arrivedAt: string | null
  departedAt: string | null
  remark: string | null
  devices: RecordDevice[]
}
