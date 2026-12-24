import { http } from './http'

export interface DeliveryTokenResult {
  token: string
  downloadUrl: string
  expiresAt: string
}

export interface SrDocumentResult {
  srNo: string
  sizeBytes: number
  generatedAt: string
}

export const deliveryApi = {
  /** 生成/重新生成电子工单 JPG（服务端渲染） */
  generateDocument(srNo: string): Promise<SrDocumentResult> {
    return http.post<SrDocumentResult>(
      `/records/${encodeURIComponent(srNo)}/document`,
    )
  },

  /** 生成客户扫码下载令牌（App 用它画二维码） */
  createToken(srNo: string): Promise<DeliveryTokenResult> {
    return http.post<DeliveryTokenResult>(
      `/records/${encodeURIComponent(srNo)}/delivery-token`,
    )
  },
}
