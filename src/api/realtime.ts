import { io } from 'socket.io-client'
import { JobEventType, type JobCloudEvent } from '@/types/job'

export interface RealtimeHandlers {
  onEvent?: (event: JobCloudEvent) => void
  onStatusChange?: (connected: boolean) => void
  /** 账号在别处登录，当前会话已被顶掉 */
  onSessionRevoked?: () => void
}

export interface RealtimeConnection {
  disconnect: () => void
}

const EVENT_NAMES: JobEventType[] = Object.values(JobEventType)

/**
 * 连接后端 Socket.IO（命名空间 /ws）。
 * 断线由 socket.io 自动重连；重连后调用方需要重新拉取列表（事件不落库）。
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

  for (const name of EVENT_NAMES) {
    socket.on(name, (event: JobCloudEvent) => handlers.onEvent?.(event))
  }

  socket.on('session.revoked', () => handlers.onSessionRevoked?.())

  return {
    disconnect: () => {
      socket.removeAllListeners()
      socket.close()
    },
  }
}
