export interface StaffProfile {
  staffId: string
  name: string
  nameEn: string | null
  position: string | null
  initials: string | null
}

export interface OtpSendResult {
  /** 脱敏后的收件邮箱，如 `z***@seitopos.com` */
  emailMasked: string
  expiresAt: string
  /** 冷却截止时间（ISO-8601）；旧版本后端可能不返回，缺省时前端按 60s 处理 */
  cooldownEndsAt?: string
}

export interface LoginResult {
  token: string
  expiresAt: string
  staff: StaffProfile
}
