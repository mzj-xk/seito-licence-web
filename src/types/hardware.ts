/** 保養範圍（PRD P07 卡片右上角標籤） */
export const WARRANTY_SCOPES = ['PARTS_AND_LABOUR', 'LABOUR_ONLY', 'NONE'] as const

export type WarrantyScope = (typeof WARRANTY_SCOPES)[number]

/** 設備歸屬（PRD P14 借機） */
export const EQUIPMENT_STATUSES = ['CUSTOMER', 'SEITO_EQUIPMENT'] as const

export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number]

/** 設備狀態（旧版 li_item.status） */
export const DEVICE_STATUSES = [
  'IN_USE',
  'IDLE',
  'UNDER_REPAIR',
  'WRITTEN_OFF',
  'ON_LOAN',
] as const

export type DeviceStatus = (typeof DEVICE_STATUSES)[number]

export interface EquipmentTypeSummary {
  code: string
  nameZh: string
  nameEn: string | null
}

export interface HardwareModelSummary {
  code: string
  nameZh: string
  nameEn: string | null
  brand: string | null
}

/** 單張硬體卡片（PRD P07） */
export interface HardwareItem {
  id: string
  sn: string
  model: HardwareModelSummary
  equipmentType: EquipmentTypeSummary | null
  equipmentStatus: EquipmentStatus
  status: DeviceStatus
  warrantyScope: WarrantyScope
  warrantyStart: string | null
  warrantyEnd: string | null
  currentWarrantyScope: WarrantyScope | null
  currentWarrantyStart: string | null
  currentWarrantyEnd: string | null
  deliveredAt: string | null
  startUseDate: string | null
  location: string | null
  locationAdditional: string | null
  remark: string | null
}

export interface ShopHardware {
  shop: {
    shopCode: string
    name: string
    client: {
      clientCode: string
      name: string
    }
  }
  hardware: HardwareItem[]
}
