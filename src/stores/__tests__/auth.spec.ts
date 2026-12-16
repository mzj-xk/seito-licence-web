import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { LoginResult } from '@/types/auth'
import { useAuthStore } from '../auth'

const STORAGE_KEY = 'seito.session'

const loginResult: LoginResult = {
  token: 'token-abc',
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  staff: {
    staffId: '0001234',
    name: 'Zoey',
    nameEn: null,
    position: '現場支援工程師',
    initials: 'Z',
  },
}

function storeSession(session: LoginResult): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

describe('auth store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('signIn 后进入已登录状态并持久化会话', () => {
    const auth = useAuthStore()
    auth.signIn(loginResult)

    expect(auth.signedIn).toBe(true)
    expect(auth.expired).toBe(false)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({
      token: 'token-abc',
      staff: { staffId: '0001234' },
    })
  })

  it('expiresAt 已过时 expired 为 true，但 signedIn 仍为 true', () => {
    const auth = useAuthStore()
    auth.signIn({
      ...loginResult,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    })

    expect(auth.signedIn).toBe(true)
    expect(auth.expired).toBe(true)
  })

  it('signOut 清空状态与 localStorage', () => {
    const auth = useAuthStore()
    auth.signIn(loginResult)

    auth.signOut()

    expect(auth.signedIn).toBe(false)
    expect(auth.staff).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('启动时读取未过期的会话', () => {
    storeSession(loginResult)

    const auth = useAuthStore()

    expect(auth.signedIn).toBe(true)
    expect(auth.expired).toBe(false)
    expect(auth.staff?.staffId).toBe('0001234')
  })

  it('启动时清理已过期的会话', () => {
    storeSession({
      ...loginResult,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    })

    const auth = useAuthStore()

    expect(auth.signedIn).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('启动时丢弃无法解析的会话', () => {
    localStorage.setItem(STORAGE_KEY, '{not-json')

    const auth = useAuthStore()

    expect(auth.signedIn).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
