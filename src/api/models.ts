import { http } from './http'
import type { ModelSummary, PartListParams, PartSummary } from '@/types/part'

export const modelsApi = {
  async list(): Promise<ModelSummary[]> {
    const data = await http.get<{ models: ModelSummary[] }>('/models')
    return data.models
  },

  async parts(
    modelCode: string,
    params: Pick<PartListParams, 'kw' | 'sort'> = {},
  ): Promise<PartSummary[]> {
    const data = await http.get<{ parts: PartSummary[] }>(
      `/models/${encodeURIComponent(modelCode)}/parts`,
      params,
    )
    return data.parts
  },
}
