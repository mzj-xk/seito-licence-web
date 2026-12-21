import { io } from 'socket.io-client'

/** 后端由数据库变更驱动推送的工单事件（CloudEvents 1.0） */
export interface JobRealtimeEvent {
  specversion: '1.0'
  id: string
  source: string
  type: 'job.created' | 'job.updated' | 'job.reassigned' | 'job.deleted'
  subject: string
  time: string
  data: {
    jobId: string
    jobNo: string
    assigneeId: string
    category: string | null
    fromAssigneeId?: string | null
    toAssigneeId?: string | null
  }
}

export const JOB_EVENT_NAMES = [
  'job.created',
  'job.updated',
  'job.reassigned',
  'job.deleted',
] as const

export interface RealtimeHandlers {
  onStatusChange?: (connected: boolean) => void
  /** 账号在别处登录，当前会话已被顶掉 */
  onSessionRevoked?: () => void
  /** 工单变更（数据库变更驱动） */
  onJobEvent?: (event: JobRealtimeEvent) => void
}

export interface RealtimeConnection {
  disconnect: () => void
}

/**
 * 连接后端 Socket.IO（命名空间 /ws）。
 * 工单事件由后端监听数据库变更后推送；这里接收 `job.*` 与 `session.revoked`。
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

  for (const name of JOB_EVENT_NAMES) {
    socket.on(name, (event: JobRealtimeEvent) => handlers.onJobEvent?.(event))
  }

  return {
    disconnect: () => {
      socket.removeAllListeners()
      socket.close()
    },
  }
}
