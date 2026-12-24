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
  /** 生成/重新生成电子工单 JPG（服务端渲染）；blank 只印 SR 单号，用于校对版面 */
  generateDocument(srNo: string, options: { blank?: boolean } = {}): Promise<SrDocumentResult> {
    const query = options.blank ? '?blank=1' : ''
    return http.post<SrDocumentResult>(`/records/${encodeURIComponent(srNo)}/document${query}`)
  },

  /** 读取已生成的电子工单 JPG（预览用） */
  fetchDocument(srNo: string): Promise<Blob> {
    return http.getBlob(`/records/${encodeURIComponent(srNo)}/document`)
  },

  /** 生成客户扫码下载令牌（App 用它画二维码） */
  createToken(srNo: string): Promise<DeliveryTokenResult> {
    return http.post<DeliveryTokenResult>(`/records/${encodeURIComponent(srNo)}/delivery-token`)
  },
}
