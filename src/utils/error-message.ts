import type { MessageKey } from '@/i18n/types'

/**
 * 业务码 → 本地化文案 key。
 * 未收录的码（含后端新增但前端未跟进的）统一回退到 errors.unknown。
 */
const ERROR_KEYS: Readonly<Record<number, MessageKey>> = {
  0: 'errors.network',
  400100: 'errors.validation',
  400101: 'errors.invalidOpId',
  400102: 'errors.staffEmailMissing',
  401100: 'errors.unauthorized',
  401101: 'errors.sessionRevoked',
  401102: 'errors.sessionExpired',
  401103: 'errors.otpInvalid',
  401104: 'errors.otpExpired',
  401105: 'errors.otpAttemptsExceeded',
  403100: 'errors.forbidden',
  403101: 'errors.geofence',
  403102: 'errors.jobStateInvalid',
  404000: 'errors.notFound',
  404100: 'errors.jobNotFound',
  404101: 'errors.hardwareNotFound',
  404102: 'errors.serviceRecordNotFound',
  404103: 'errors.clientNotFound',
  404104: 'errors.staffNotFound',
  404105: 'errors.partNotFound',
  404106: 'errors.modelNotFound',
  404107: 'errors.shopNotFound',
  409000: 'errors.conflict',
  409100: 'errors.idempotencyConflict',
  409101: 'errors.partCodeExists',
  413100: 'errors.fileTooLarge',
  415100: 'errors.unsupportedMediaType',
  429100: 'errors.rateLimited',
  500100: 'errors.server',
  500101: 'errors.mailSendFailed',
}

export function errorMessageKey(code: number | null): MessageKey {
  if (code === null) {
    return 'errors.unknown'
  }

  return ERROR_KEYS[code] ?? 'errors.unknown'
}
