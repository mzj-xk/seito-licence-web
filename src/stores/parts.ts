import { ref } from 'vue'
import { defineStore } from 'pinia'
import { errorCodeOf } from '@/api/http'
import { modelsApi } from '@/api/models'
import { partsApi } from '@/api/parts'
import type {
  CreatePartPayload,
  ModelSummary,
  PartSort,
  PartSummary,
  UpdatePartPayload,
} from '@/types/part'

export const usePartStore = defineStore('parts', () => {
  const parts = ref<PartSummary[]>([])
  const models = ref<ModelSummary[]>([])
  const loading = ref(false)
  const errorCode = ref<number | null>(null)

  const keyword = ref('')
  const modelCode = ref('')
  const sort = ref<PartSort>('min_stock_desc')

  async function loadModels(): Promise<void> {
    try {
      models.value = await modelsApi.list()
    } catch (error) {
      errorCode.value = errorCodeOf(error) ?? 0
    }
  }

  async function load(): Promise<void> {
    loading.value = true
    errorCode.value = null

    try {
      parts.value = await partsApi.list({
        kw: keyword.value.trim() || undefined,
        modelCode: modelCode.value || undefined,
        sort: sort.value,
        includeModelCodes: true,
      })
    } catch (error) {
      errorCode.value = errorCodeOf(error) ?? 0
    } finally {
      loading.value = false
    }
  }

  async function create(payload: CreatePartPayload): Promise<PartSummary> {
    const part = await partsApi.create(payload)
    upsert(part)
    return part
  }

  async function update(
    code: string,
    payload: UpdatePartPayload,
  ): Promise<PartSummary> {
    const part = await partsApi.update(code, payload)
    upsert(part)
    return part
  }

  async function remove(code: string): Promise<void> {
    await partsApi.remove(code)
    parts.value = parts.value.filter((part) => part.code !== code)
  }

  function upsert(part: PartSummary): void {
    const index = parts.value.findIndex((item) => item.code === part.code)

    if (index >= 0) {
      parts.value[index] = part
    } else {
      parts.value.unshift(part)
    }
  }

  return {
    parts,
    models,
    loading,
    errorCode,
    keyword,
    modelCode,
    sort,
    loadModels,
    load,
    create,
    update,
    remove,
    upsert,
  }
})
