import { http } from './http'

export interface GeocodeAddressPayload {
  address1: string
  address2?: string
  address3?: string
}

export interface GeocodeResult {
  address: string
  lat: number
  lng: number
  level: string | null
  coordSystem: 'GCJ02'
}

/** ⚠️ 仅供 Web 调试端：三行地址 → 高德 GCJ-02 坐标 */
export const geocodeApi = {
  geocode(payload: GeocodeAddressPayload): Promise<GeocodeResult> {
    return http.post<GeocodeResult>('/debug/geocode', payload)
  },
}
