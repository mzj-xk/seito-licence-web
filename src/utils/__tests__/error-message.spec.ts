import { describe, expect, it } from 'vitest'
import { errorMessageKey } from '../error-message'

describe('errorMessageKey', () => {
  it('网络错误（code 0）映射到网络提示', () => {
    expect(errorMessageKey(0)).toBe('errors.network')
  })

  it('已知业务码映射到对应文案 key', () => {
    expect(errorMessageKey(409101)).toBe('errors.partCodeExists')
    expect(errorMessageKey(404100)).toBe('errors.jobNotFound')
    expect(errorMessageKey(404105)).toBe('errors.partNotFound')
    expect(errorMessageKey(413100)).toBe('errors.fileTooLarge')
    expect(errorMessageKey(415100)).toBe('errors.unsupportedMediaType')
    expect(errorMessageKey(403102)).toBe('errors.jobStateInvalid')
  })

  it('未知码与 null 回退到通用文案', () => {
    expect(errorMessageKey(999999)).toBe('errors.unknown')
    expect(errorMessageKey(null)).toBe('errors.unknown')
  })
})
