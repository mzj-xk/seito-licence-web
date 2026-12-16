import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { applyAuthHeader } from '../http'

function makeConfig(): InternalAxiosRequestConfig {
  return { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
}

describe('applyAuthHeader', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('未登录时不带 Authorization', () => {
    const config = applyAuthHeader(makeConfig())

    expect(config.headers.get('Authorization')).toBeFalsy()
  })

  it('已登录时带 Bearer token', () => {
    useAuthStore().signIn({
      token: 'token-abc',
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      staff: {
        staffId: '0001234',
        name: 'Zoey',
        nameEn: null,
        position: null,
        initials: null,
      },
    })

    const config = applyAuthHeader(makeConfig())

    expect(config.headers.get('Authorization')).toBe('Bearer token-abc')
  })
})
