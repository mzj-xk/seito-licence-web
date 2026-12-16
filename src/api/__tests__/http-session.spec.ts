import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ApiError, http, setUnauthorizedHandler } from '../http'

const { requestMock, clientMock } = vi.hoisted(() => {
  const requestMock = vi.fn<(...args: unknown[]) => Promise<unknown>>()

  return {
    requestMock,
    clientMock: {
      request: requestMock,
      interceptors: { request: { use: vi.fn<() => void>() } },
    },
  }
})

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>()

  return {
    ...actual,
    default: {
      create: () => clientMock,
      isAxiosError: actual.default.isAxiosError,
    },
  }
})

function envelope(code: number) {
  return {
    data: { code, message: 'boom', data: null, traceId: 'trace-1', timestamp: '' },
  }
}

describe('http 会话失效处理', () => {
  const handler = vi.fn<() => void>()

  beforeEach(() => {
    setActivePinia(createPinia())
    requestMock.mockReset()
    handler.mockReset()
    setUnauthorizedHandler(handler)
  })

  it('401102（会话过期）触发 unauthorized handler 并抛 ApiError', async () => {
    requestMock.mockResolvedValue(envelope(401102))

    await expect(http.get('/jobs')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('401100 / 401101 同样触发 handler', async () => {
    requestMock.mockResolvedValue(envelope(401100))
    await expect(http.get('/jobs')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledTimes(1)

    requestMock.mockResolvedValue(envelope(401101))
    await expect(http.get('/jobs')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('401103（验证码错误）不触发 handler，正常抛 ApiError', async () => {
    requestMock.mockResolvedValue(envelope(401103))

    await expect(http.get('/auth/otp/verify')).rejects.toMatchObject({ code: 401103 })
    expect(handler).not.toHaveBeenCalled()
  })

  it('HTTP 错误响应里的 401101 也触发 handler', async () => {
    requestMock.mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 401',
      response: {
        data: { code: 401101, message: 'revoked', traceId: 'trace-1' },
      },
    })

    await expect(http.get('/jobs')).rejects.toMatchObject({ code: 401101 })
    expect(handler).toHaveBeenCalledTimes(1)
  })
})
