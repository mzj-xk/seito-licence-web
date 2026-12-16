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
 * 登录会话。token 由请求层（src/api/http.ts）注入 Authorization；
 * 后端当前还不校验，等 SessionGuard 上线后前端无需再改。
 */
export const useAuthStore = defineStore('auth', () => {
  const initial = readSession()

  const token = ref<string | null>(initial?.token ?? null)
  const staff = ref<StaffProfile | null>(initial?.staff ?? null)
  const expiresAt = ref<string | null>(initial?.expiresAt ?? null)

  const signedIn = computed(() => token.value !== null)

  /** 会话是否已过期；登录态判定由 signedIn 负责，两者分开以便守卫先过期后拦截 */
  const expired = computed(
    () => expiresAt.value === null || new Date(expiresAt.value).getTime() <= Date.now(),
  )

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

  return { token, staff, expiresAt, signedIn, expired, signIn, signOut }
})
