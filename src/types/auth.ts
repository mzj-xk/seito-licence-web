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
}

export interface LoginResult {
  token: string
  expiresAt: string
  staff: StaffProfile
}
