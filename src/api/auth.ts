import { http } from './http'
import type { LoginResult, OtpSendResult } from '@/types/auth'

export const authApi = {
  sendOtp(staffId: string): Promise<OtpSendResult> {
    return http.post<OtpSendResult>('/auth/otp/send', { staffId })
  },

  verifyOtp(staffId: string, code: string): Promise<LoginResult> {
    return http.post<LoginResult>('/auth/otp/verify', { staffId, code })
  },
}
