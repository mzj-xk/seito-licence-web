import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { ApiError } from '@/api/http'
import { modelsApi } from '@/api/models'
import { partsApi } from '@/api/parts'
import { uploadsApi } from '@/api/uploads'
import type { PartSummary, UploadResult } from '@/types/part'
import PartFormView from '../PartFormView.vue'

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
    list: vi.fn<() => Promise<unknown[]>>(),
    parts: vi.fn<() => Promise<PartSummary[]>>(),
  },
}))

vi.mock('@/api/uploads', () => ({
  uploadsApi: { upload: vi.fn<() => Promise<UploadResult>>() },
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

async function mountForm(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/parts', name: 'part-list', component: { template: '<div />' } },
      {
        path: '/parts/new',
        name: 'part-create',
        component: { template: '<div />' },
      },
      {
        path: '/parts/:code/edit',
        name: 'part-edit',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(path)
  await router.isReady()

  const wrapper = mount(PartFormView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return { wrapper, router }
}

async function setNumber(
  wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper'],
  testId: string,
  value: string,
) {
  await wrapper.get(`[data-testid="${testId}"]`).get('input').setValue(value)
  await flushPromises()
}

describe('PartFormView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'

    vi.mocked(modelsApi.list).mockResolvedValue([
      { code: 'TM-T88', nameZh: '熱感票據印機', nameEn: 'Printer', brand: 'Epson' },
    ])
  })

  it('新建：必填未填时禁用提交，填好后提交并返回列表', async () => {
    vi.mocked(partsApi.create).mockResolvedValue(part)
    const { wrapper, router } = await mountForm('/parts/new')

    expect(wrapper.get('[data-testid="submit-part"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-testid="part-code"]').setValue('PART-009')
    await wrapper.get('[data-testid="part-name-zh"]').setValue('齒輪')
    await setNumber(wrapper, 'part-price', '260')
    await setNumber(wrapper, 'part-min-stock', '9')
    await wrapper.get('[data-testid="model-TM-T88"]').get('input').setValue(true)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(partsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'PART-009',
        nameZh: '齒輪',
        price: 260,
        minStock: 9,
        currency: 'HKD',
        status: 'ACTIVE',
        modelCodes: ['TM-T88'],
      }),
    )
    expect(router.currentRoute.value.name).toBe('part-list')
  })

  it('编辑：加载现有零件并提交 PATCH', async () => {
    vi.mocked(partsApi.get).mockResolvedValue(part)
    vi.mocked(partsApi.update).mockResolvedValue({ ...part, minStock: 99 })
    const { wrapper } = await mountForm('/parts/PART-001/edit')

    expect((wrapper.get('[data-testid="part-code"]').element as HTMLInputElement).value).toBe(
      'PART-001',
    )
    expect(wrapper.get('[data-testid="part-code"]').attributes('disabled')).toBeDefined()

    await setNumber(wrapper, 'part-min-stock', '99')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(partsApi.update).toHaveBeenCalledWith(
      'PART-001',
      expect.objectContaining({ minStock: 99 }),
    )
  })

  it('编号冲突（409101）显示具体错误文案', async () => {
    vi.mocked(partsApi.create).mockRejectedValue(
      new ApiError(409101, 'Part PART-009 already exists'),
    )
    const { wrapper } = await mountForm('/parts/new')

    await wrapper.get('[data-testid="part-code"]').setValue('PART-009')
    await wrapper.get('[data-testid="part-name-zh"]').setValue('齒輪')
    await setNumber(wrapper, 'part-price', '260')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-testid="form-error"]').text()).toContain(
      '零件編號已存在',
    )
  })

  it('编号格式不合法时显示行内错误', async () => {
    const { wrapper } = await mountForm('/parts/new')

    const code = wrapper.get('[data-testid="part-code"]')
    await code.setValue('PART 001')
    await code.trigger('blur')
    // el-form-item 的错误提示有 100ms 防抖，等它落到 DOM 上
    await new Promise((resolve) => setTimeout(resolve, 150))

    expect(wrapper.text()).toContain('只可包含字母、數字、底線或連字號')
  })

  it('上传图片后写入 iconUrl 并显示预览', async () => {
    vi.mocked(uploadsApi.upload).mockResolvedValue({
      url: '/uploads/p.png',
      size: 10,
      mimeType: 'image/png',
    })
    const { wrapper } = await mountForm('/parts/new')

    const input = wrapper
      .get('[data-testid="part-icon-input"]')
      .get('input[type="file"]')
    const file = new File(['x'], 'p.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { value: [file] })
    await input.trigger('change')
    await flushPromises()

    expect(uploadsApi.upload).toHaveBeenCalledWith(file)
    expect(wrapper.find('img.icon-preview').exists()).toBe(true)
  })
})
