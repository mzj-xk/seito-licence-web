import { http } from './http'

export interface PushTestResult {
  enabled: boolean
  dryRun: boolean
  tokens: number
  successCount: number
  failureCount: number
  reason?: 'disabled' | 'no-token'
}

export const devicesApi = {
  /** 上报 FCM token（Web 调试用） */
  registerPushToken(
    token: string,
    platform: 'android' | 'ios' | 'web' = 'web',
  ): Promise<{ registered: boolean }> {
    return http.post<{ registered: boolean }>('/devices/push-token', {
      token,
      platform,
    })
  },

  /** 给自己发一条测试推送 */
  sendTestPush(token?: string): Promise<PushTestResult> {
    return http.post<PushTestResult>('/push/test', token ? { token } : {})
  },
}
