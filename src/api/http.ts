import axios, {
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { useAuthStore } from '@/stores/auth'

export const OK_CODE = 200000

export interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
  traceId: string
  timestamp: string
}

/** 业务错误：code 为后端业务码（见契约 §1.2），message 仅供开发排查 */
export class ApiError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly traceId?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function errorCodeOf(error: unknown): number | null {
  return error instanceof ApiError ? error.code : null
}

// 不写死 Content-Type：普通对象由 axios 设为 application/json，
// FormData（图片上传）由 axios 自动带 boundary。
const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 15000,
})

/**
 * 登录后为每个请求带上 token。
 * 后端当前还不校验，先带上是为了 SessionGuard 上线时前端无需再改。
 */
export function applyAuthHeader(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  const token = useAuthStore().token

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
}

client.interceptors.request.use(applyAuthHeader)

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await client.request<ApiEnvelope<T>>(config)
    const body = response.data

    if (body.code !== OK_CODE) {
      throw new ApiError(body.code, body.message, body.traceId)
    }

    return body.data
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }

    if (axios.isAxiosError(error)) {
      const body = error.response?.data as Partial<ApiEnvelope<unknown>> | undefined

      if (body && typeof body.code === 'number') {
        throw new ApiError(body.code, body.message ?? error.message, body.traceId)
      }

      throw new ApiError(0, error.message)
    }

    throw error
  }
}

export const http = {
  get: <T>(url: string, params?: Record<string, unknown>): Promise<T> =>
    request<T>({ method: 'GET', url, params }),
  post: <T>(url: string, data?: unknown): Promise<T> =>
    request<T>({ method: 'POST', url, data }),
  patch: <T>(url: string, data?: unknown): Promise<T> =>
    request<T>({ method: 'PATCH', url, data }),
  delete: <T>(url: string): Promise<T> => request<T>({ method: 'DELETE', url }),
  postForm: <T>(url: string, form: FormData): Promise<T> =>
    request<T>({ method: 'POST', url, data: form }),
}
