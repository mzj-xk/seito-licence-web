import { http } from './http'

export interface LogLine {
  time: string
  level: string
  context: string | null
  message: string
}

export interface LogQueryResult {
  date: string
  lines: LogLine[]
  totalLines: number
  truncated: boolean
}

export interface LogQueryParams {
  date?: string
  /** 逗号分隔的级别；不传 = 全部 */
  level?: string
  tail?: number
}

export const logsApi = {
  /** 有日志的日期（新→旧） */
  dates(): Promise<{ dates: string[] }> {
    return http.get<{ dates: string[] }>('/logs/dates')
  },

  /** 按日期 + 级别读取尾部 N 行 */
  query(params: LogQueryParams): Promise<LogQueryResult> {
    return http.get<LogQueryResult>('/logs', { ...params })
  },

  /** 完整日志文件（流式下载） */
  download(date?: string): Promise<Blob> {
    const query = date ? `?date=${encodeURIComponent(date)}` : ''
    return http.getBlob(`/logs/download${query}`)
  },
}
