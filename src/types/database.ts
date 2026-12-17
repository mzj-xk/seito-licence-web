/** 数据库浏览（调试用）的只读响应类型，字段与 `GET /api/db/*` 一一对应 */

export interface DbColumn {
  name: string
  dataType: string
  nullable: boolean
  primaryKey: boolean
}

/** 后端已把日期转 ISO、bigint / Decimal 转字符串、jsonb 转 JSON 文本 */
export type DbCellValue = string | number | boolean | null

export type DbRow = Record<string, DbCellValue>

export interface DbTable {
  name: string
  /** 表用途，来自数据库 `COMMENT ON TABLE`；没写注释时为 null */
  comment: string | null
  rowCount: number
  columns: DbColumn[]
}

export interface DbTablePage {
  table: string
  columns: DbColumn[]
  rows: DbRow[]
  total: number
  limit: number
  offset: number
}
