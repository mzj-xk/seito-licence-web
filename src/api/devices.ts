import { http } from './http'

export type PushProvider = 'fcm' | 'jpush'

export interface PushTestResult {
  enabled: boolean
  dryRun: boolean
  tokens: number
  successCount: number
  failureCount: number
  reason?: 'disabled' | 'no-token'
  /** 按渠道拆分的结果（fcm / jpush） */
  providers?: Record<string, { tokens: number; successCount: number; failureCount: number }>
}

export const devicesApi = {
  /** 上报 FCM token（Web 调试用） */
  registerPushToken(
    token: string,
    platform: 'android' | 'ios' | 'web' = 'web',
    provider: PushProvider = 'fcm',
  ): Promise<{ registered: boolean }> {
    return http.post<{ registered: boolean }>('/devices/push-token', {
      token,
      platform,
      provider,
    })
  },

  /** 给当前工号（或指定工号）发一条测试推送；指定 provider 时只发给该渠道的设备 */
  sendTestPush(
    token?: string,
    provider?: PushProvider,
    staffCode?: string,
  ): Promise<PushTestResult> {
    const body: Record<string, unknown> = {}

    if (token) body.token = token
    if (provider) body.provider = provider
    if (staffCode) body.staffCode = staffCode

    return http.post<PushTestResult>('/push/test', body)
  },
}
