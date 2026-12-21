import { http } from './http'
import type { ModelSummary } from '@/types/part'

export const modelsApi = {
  async list(): Promise<ModelSummary[]> {
    const data = await http.get<{ models: ModelSummary[] }>('/models')
    return data.models
  },
}
