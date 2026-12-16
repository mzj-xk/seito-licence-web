import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { LoginResult, StaffProfile } from '@/types/auth'

const STORAGE_KEY = 'seito.session'

interface StoredSession {
  token: string
  expiresAt: string
  staff: StaffProfile
}

function readSession(): StoredSession | null {
  const raw = localStorage.getItem(STORAGE_KEY)

  if (!raw) {
    return null
  }

  try {
    const parsed = JSON.parse(raw) as StoredSession

    if (!parsed.token || new Date(parsed.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }

    return parsed
  } catch {
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

/**
 * 登录会话。当前后端还不校验 token（App 仍在对接其它接口），
 * 这里只负责保存并持久化，等鉴权上线后再在请求层带上。
 */
export const useAuthStore = defineStore('auth', () => {
  const initial = readSession()

  const token = ref<string | null>(initial?.token ?? null)
  const staff = ref<StaffProfile | null>(initial?.staff ?? null)
  const expiresAt = ref<string | null>(initial?.expiresAt ?? null)

  const signedIn = computed(() => token.value !== null)

  function signIn(result: LoginResult): void {
    token.value = result.token
    staff.value = result.staff
    expiresAt.value = result.expiresAt

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        token: result.token,
        expiresAt: result.expiresAt,
        staff: result.staff,
      } satisfies StoredSession),
    )
  }

  function signOut(): void {
    token.value = null
    staff.value = null
    expiresAt.value = null
    localStorage.removeItem(STORAGE_KEY)
  }

  return { token, staff, expiresAt, signedIn, signIn, signOut }
})
