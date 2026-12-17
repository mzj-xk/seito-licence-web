import { http } from './http'
import type { DbTable, DbTablePage } from '@/types/database'

export interface DbTableRowsParams {
  limit: number
  offset: number
}

/** 调试用只读数据库浏览（后端 `GET /api/db/*`，非 production 默认开启） */
export const databaseApi = {
  async tables(): Promise<DbTable[]> {
    const data = await http.get<{ tables: DbTable[] }>('/db/tables')
    return data.tables
  },

  rows(table: string, params: DbTableRowsParams): Promise<DbTablePage> {
    return http.get<DbTablePage>(`/db/tables/${encodeURIComponent(table)}/rows`, {
      limit: params.limit,
      offset: params.offset,
    })
  },
}
