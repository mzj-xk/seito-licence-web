import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { JobCloudEvent } from '@/types/job'

const { ioMock, socketMock } = vi.hoisted(() => {
  const socketMock = {
    on: vi.fn<(event: string, handler: (...args: unknown[]) => void) => void>(),
    removeAllListeners: vi.fn<() => void>(),
    close: vi.fn<() => void>(),
  }

  return {
    socketMock,
    ioMock: vi.fn<
      (url: string, options: { auth?: { token: string } }) => typeof socketMock
    >(() => socketMock),
  }
})

vi.mock('socket.io-client', () => ({ io: ioMock }))

const { connectRealtime } = await import('../realtime')

const handlers = { onEvent: vi.fn<(event: JobCloudEvent) => void>() }

describe('connectRealtime', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('有 token 时通过握手 auth 传给后端', () => {
    connectRealtime('http://localhost:3000/ws', handlers, 'token-1')

    expect(ioMock).toHaveBeenCalledWith(
      'http://localhost:3000/ws',
      expect.objectContaining({ auth: { token: 'token-1' } }),
    )
  })

  it('未登录时不带 auth', () => {
    connectRealtime('http://localhost:3000/ws', handlers, null)

    expect(ioMock.mock.calls[0]?.[1]).toMatchObject({ auth: undefined })
  })

  it('disconnect 会移除监听并关闭连接', () => {
    const connection = connectRealtime('http://localhost:3000/ws', handlers, null)

    connection.disconnect()

    expect(socketMock.removeAllListeners).toHaveBeenCalled()
    expect(socketMock.close).toHaveBeenCalled()
  })
})
