import type { ClientRef } from './client'

/** 门店（旧版 li_client.type = Shop） */
export interface ShopSummary {
  shopCode: string
  clientCode: string
  clientName: string
  name: string
  nameEn: string | null
  address1: string | null
  address2: string | null
  address3: string | null
  contact: string | null
  tel: string | null
  region: string
  maActive: boolean
}

export interface ShopDetail extends ShopSummary {
  client: ClientRef
  lat: number | null
  lng: number | null
  /** 坐标的坐标系（与 staff-status 请求的 coordSystem 对齐）；没有坐标时为 null */
  coordSystem: 'GCJ02' | 'WGS84' | null
  broadbandCompany: string | null
  broadbandExpiry: string | null
  fixedIp: boolean
  currentIp: string | null
  method1: string | null
  port1: number | null
  method2: string | null
  port2: number | null
  remoteContact: string | null
  remoteRemark: string | null
  remoteUpdatedAt: string | null
  createdAt: string
  updatedAt: string
}

/** 工单里携带的门店信息 */
export interface ShopRef {
  shopCode: string
  clientCode: string
  name: string
  address1: string | null
  address2: string | null
  address3: string | null
  contact: string | null
  tel: string | null
  region: string
  lat: number | null
  lng: number | null
}

/** 门店坐标缓存行（li_app_shop_location，带门店名与地址） */
export interface ShopLocationRow {
  shopCode: string
  shopName: string | null
  address: string | null
  lat: number
  lng: number
  coordSystem: string
  accuracy: string | null
  addressHash: string
  updatedAt: string
}
