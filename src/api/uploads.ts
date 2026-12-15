import { http } from './http'
import type { UploadResult } from '@/types/part'

export const uploadsApi = {
  upload(file: File): Promise<UploadResult> {
    const form = new FormData()
    form.append('file', file)
    return http.postForm<UploadResult>('/uploads', form)
  },
}
