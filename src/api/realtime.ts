import { io } from 'socket.io-client'

export interface RealtimeHandlers {
  onStatusChange?: (connected: boolean) => void
  /** 账号在别处登录，当前会话已被顶掉 */
  onSessionRevoked?: () => void
}

export interface RealtimeConnection {
  disconnect: () => void
}

/**
 * 连接后端 Socket.IO（命名空间 /ws）。
 * 工单写操作**不推送**任何事件，这里只接收 `session.revoked`。
 * `token` 走握手 auth，后端用它校验会话。
 */
export function connectRealtime(
  url: string,
  handlers: RealtimeHandlers,
  token?: string | null,
): RealtimeConnection {
  const socket = io(url, {
    transports: ['websocket'],
    reconnectionDelayMax: 10_000,
    auth: token ? { token } : undefined,
  })

  socket.on('connect', () => handlers.onStatusChange?.(true))
  socket.on('disconnect', () => handlers.onStatusChange?.(false))
  socket.on('session.revoked', () => handlers.onSessionRevoked?.())

  return {
    disconnect: () => {
      socket.removeAllListeners()
      socket.close()
    },
  }
}
