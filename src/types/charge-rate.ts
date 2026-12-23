/** 后端返回的字符串枚举，展示文案按值映射；未知值原样显示 */
export const CHARGE_CATEGORIES = [
  'ON_SITE_LABOR',
  'REMOTE',
  'LOAN',
  'TRANSPORT',
  'HARDWARE_REPAIR',
  'INSPECTION_FEE',
  'COLLECT_FEE',
  'DELIVERY_FEE',
  'PARTS_SURCHARGE',
] as const

export interface ChargeRate {
  id: string
  region: string
  currency: string
  category: string
  timeBand: string | null
  area: string | null
  deviceClass: string | null
  unit: string
  amount: number
  minQty: number | null
  minAmount: number | null
  note: string | null
  /** 生效日，YYYY-MM-DD */
  effectiveFrom: string
}
