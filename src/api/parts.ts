import { http } from './http'
import type {
  CreatePartPayload,
  PartListParams,
  PartSummary,
  UpdatePartPayload,
} from '@/types/part'

export const partsApi = {
  async list(params: PartListParams = {}): Promise<PartSummary[]> {
    const data = await http.get<{ parts: PartSummary[] }>(
      '/parts',
      toQuery(params),
    )
    return data.parts
  },

  get(code: string): Promise<PartSummary> {
    return http.get<PartSummary>(`/parts/${encodeURIComponent(code)}`)
  },

  async modelsOfPart(
    code: string,
  ): Promise<Array<{ code: string; nameZh: string; nameEn: string | null }>> {
    const data = await http.get<{
      models: Array<{ code: string; nameZh: string; nameEn: string | null }>
    }>(`/parts/${encodeURIComponent(code)}/models`)
    return data.models
  },

  create(payload: CreatePartPayload): Promise<PartSummary> {
    return http.post<PartSummary>('/parts', payload)
  },

  update(code: string, payload: UpdatePartPayload): Promise<PartSummary> {
    return http.patch<PartSummary>(`/parts/${encodeURIComponent(code)}`, payload)
  },

  remove(code: string): Promise<{ code: string; deleted: true }> {
    return http.delete<{ code: string; deleted: true }>(
      `/parts/${encodeURIComponent(code)}`,
    )
  },
}

function toQuery(params: PartListParams): Record<string, unknown> | undefined {
  const query = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== '',
  )
  return query.length > 0 ? Object.fromEntries(query) : undefined
}
