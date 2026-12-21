import { beforeEach, describe, expect, it, vi } from 'vitest'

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

const handlers = { onStatusChange: vi.fn<(connected: boolean) => void>() }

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

  it('session.revoked 事件触发 onSessionRevoked', () => {
    const onSessionRevoked = vi.fn<() => void>()

    connectRealtime(
      'http://localhost:3000/ws',
      { onSessionRevoked },
      'token-1',
    )

    const call = socketMock.on.mock.calls.find(
      ([name]) => name === 'session.revoked',
    )
    expect(call).toBeTruthy()
    call?.[1]()

    expect(onSessionRevoked).toHaveBeenCalledTimes(1)
  })

  it('订阅数据库变更驱动的工单事件', () => {
    const onJobEvent = vi.fn<(event: unknown) => void>()

    connectRealtime(
      'http://localhost:3000/ws',
      { onJobEvent },
      'token-1',
    )

    const names = socketMock.on.mock.calls.map(([name]) => name)
    expect(names).toContain('job.created')
    expect(names).toContain('job.updated')
    expect(names).toContain('job.reassigned')
    expect(names).toContain('job.deleted')
    expect(names).toContain('session.revoked')

    const call = socketMock.on.mock.calls.find(([name]) => name === 'job.updated')
    call?.[1]({ type: 'job.updated', data: { jobNo: '2612-00001' } })
    expect(onJobEvent).toHaveBeenCalledTimes(1)
  })

  it('disconnect 会移除监听并关闭连接', () => {
    const connection = connectRealtime('http://localhost:3000/ws', handlers, null)

    connection.disconnect()

    expect(socketMock.removeAllListeners).toHaveBeenCalled()
    expect(socketMock.close).toHaveBeenCalled()
  })
})
