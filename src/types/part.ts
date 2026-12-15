export const PartStatus = {
  Active: 'ACTIVE',
  Discontinued: 'DISCONTINUED',
} as const

export type PartStatus = (typeof PartStatus)[keyof typeof PartStatus]

export const PART_SORTS = ['min_stock_desc', 'code_asc'] as const

export type PartSort = (typeof PART_SORTS)[number]

export interface ModelSummary {
  code: string
  nameZh: string
  nameEn: string | null
  brand: string | null
}

export interface PartSummary {
  code: string
  nameZh: string
  nameEn: string | null
  stock: number
  minStock: number
  maxStock: number | null
  price: number
  cost: number | null
  maxDiscount: number | null
  currency: string
  iconUrl: string | null
  status: PartStatus
  modelCodes: string[]
}

export interface PartListParams {
  kw?: string
  modelCode?: string
  sort?: PartSort
  status?: PartStatus
}

export interface CreatePartPayload {
  code: string
  nameZh: string
  nameEn?: string
  stock?: number
  minStock?: number
  maxStock?: number
  price: number
  cost?: number
  maxDiscount?: number
  currency?: string
  iconUrl?: string
  status?: PartStatus
  modelCodes?: string[]
}

type NullableKeys = 'nameEn' | 'maxStock' | 'cost' | 'maxDiscount' | 'iconUrl'

export type UpdatePartPayload = Partial<
  Omit<CreatePartPayload, 'code' | NullableKeys>
> & {
  nameEn?: string | null
  maxStock?: number | null
  cost?: number | null
  maxDiscount?: number | null
  iconUrl?: string | null
}

export interface UploadResult {
  url: string
  size: number
  mimeType: string
}
