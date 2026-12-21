import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { modelsApi } from '@/api/models'
import { partsApi } from '@/api/parts'
import type { ModelSummary, PartSummary } from '@/types/part'
import { usePartStore } from '../parts'

vi.mock('@/api/parts', () => ({
  partsApi: {
    list: vi.fn<() => Promise<PartSummary[]>>(),
    get: vi.fn<() => Promise<PartSummary>>(),
    create: vi.fn<() => Promise<PartSummary>>(),
    update: vi.fn<() => Promise<PartSummary>>(),
    remove: vi.fn<() => Promise<{ code: string; deleted: true }>>(),
    modelsOfPart: vi.fn<() => Promise<Array<{ code: string; nameZh: string; nameEn: string | null }>>>(),
  },
}))

vi.mock('@/api/models', () => ({
  modelsApi: {
    list: vi.fn<() => Promise<ModelSummary[]>>(),
    parts: vi.fn<() => Promise<PartSummary[]>>(),
  },
}))

const part: PartSummary = {
  code: 'PART-001',
  nameZh: '打印頭',
  nameEn: 'Print Head',
  stock: 12,
  minStock: 8,
  maxStock: 30,
  price: 680,
  cost: 420,
  maxDiscount: 10,
  currency: 'HKD',
  iconUrl: null,
  status: 'ACTIVE',
  modelCount: 1,
  modelCodes: ['TM-T88'],
}

describe('usePartStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('默认按最少存量降序加载，并带上筛选条件', async () => {
    vi.mocked(partsApi.list).mockResolvedValue([part])
    const store = usePartStore()
    store.keyword = '打印'
    store.modelCode = 'TM-T88'

    await store.load()

    expect(partsApi.list).toHaveBeenCalledWith({
      kw: '打印',
      modelCode: 'TM-T88',
      sort: 'min_stock_desc',
      includeModelCodes: true,
    })
    expect(store.parts).toHaveLength(1)
    expect(store.loading).toBe(false)
  })

  it('空关键字不传给后端', async () => {
    vi.mocked(partsApi.list).mockResolvedValue([])
    const store = usePartStore()
    store.keyword = '   '

    await store.load()

    expect(partsApi.list).toHaveBeenCalledWith({
      kw: undefined,
      modelCode: undefined,
      sort: 'min_stock_desc',
      includeModelCodes: true,
    })
  })

  it('创建后插入列表顶部', async () => {
    vi.mocked(partsApi.create).mockResolvedValue(part)
    const store = usePartStore()

    await store.create({ code: 'PART-001', nameZh: '打印頭', price: 680 })

    expect(store.parts[0]?.code).toBe('PART-001')
  })

  it('删除后从列表移除', async () => {
    vi.mocked(partsApi.list).mockResolvedValue([part])
    vi.mocked(partsApi.remove).mockResolvedValue({
      code: 'PART-001',
      deleted: true,
    })
    const store = usePartStore()
    await store.load()

    await store.remove('PART-001')

    expect(store.parts).toHaveLength(0)
  })

  it('加载型号列表', async () => {
    vi.mocked(modelsApi.list).mockResolvedValue([
      { code: 'TM-T88', nameZh: '熱感票據印機', nameEn: 'Printer', brand: 'Epson' },
    ])
    const store = usePartStore()

    await store.loadModels()

    expect(store.models).toHaveLength(1)
  })
})
