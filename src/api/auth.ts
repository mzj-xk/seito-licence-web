import { http } from './http'
import { i18n } from '@/i18n'
import type { LoginResult, OtpSendResult } from '@/types/auth'

export const authApi = {
  /** 主动登出：服务端删除当前 token 对应的会话 */
  logout(): Promise<{ loggedOut: boolean }> {
    return http.post<{ loggedOut: boolean }>('/auth/logout')
  },

  sendOtp(staffId: string): Promise<OtpSendResult> {
    return http.post<OtpSendResult>('/auth/otp/send', {
      staffId,
      language: i18n.global.locale.value,
    })
  },

  /**
   * 校验验证码。该工号已有活跃会话时，第一次调用会返回 409200；
   * 用户确认「强制登录」后带 `force: true` 用同一个验证码重试。
   */
  verifyOtp(staffId: string, code: string, force = false): Promise<LoginResult> {
    return http.post<LoginResult>('/auth/otp/verify', {
      staffId,
      code,
      ...(force ? { force: true } : {}),
    })
  },
}
