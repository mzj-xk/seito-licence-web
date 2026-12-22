import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { ApiError } from '@/api/http'
import type { JobDetail, StaffSummary } from '@/types/job'
import type { ShopSummary } from '@/types/shop'
import JobCreateView from '../JobCreateView.vue'

vi.mock('@/api/shops', () => ({
  shopsApi: {
    list: vi.fn<() => Promise<ShopSummary[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    hardware: vi.fn<() => Promise<unknown>>(),
  },
}))
vi.mock('@/api/staff', () => ({
  staffApi: { list: vi.fn<() => Promise<StaffSummary[]>>() },
}))
vi.mock('@/api/jobs', () => ({
  jobsApi: {
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
  },
}))

const createdJob: JobDetail = {
  jobId: '2612-01024',
  jobNo: '2612-01024',
  jobType: 'SC',
  actionType: 'ON',
  category: 'normal',
  shop: {
    shopCode: 'SH001',
    name: '稻香-尖沙咀店',
    address1: null,
    address2: null,
    address3: null,
    contact: null,
    tel: null,
  },
  client: { clientCode: 'C001', name: '稻香集團' },
  assignee: {
    staffId: '0001018',
    name: '陳大文',
    nameEn: 'Frankie Chan',
    shortName: null,
    initials: 'FC',
    status: 'R',
  },
  problem: '收銀機黑屏',
  status: 'OPEN',
  myStatus: 'pending',
  priority: 'NORMAL',
  updatedAt: '2026-12-15T02:00:00.000Z',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: null,
  bookingStartInMin: null,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
  createdById: '0001018',
  createdByName: 'Mike',
  departedAt: null,
  arrivedAt: null,
  arrivedLat: null,
  arrivedLng: null,
}

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      {
        path: '/jobs/new',
        name: 'job-create',
        component: { template: '<div />' },
      },
      {
        path: '/jobs/:jobId',
        name: 'job-detail',
        component: { template: '<div />' },
      },
    ],
  })
}

async function mountForm() {
  const router = createTestRouter()
  await router.push('/jobs/new')
  await router.isReady()

  const wrapper = mount(JobCreateView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })

  await flushPromises()

  return { wrapper, router }
}

async function fillRequiredFields(wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper']) {
  await selectOption(wrapper, 'shop-select', '稻香-尖沙咀店')
  await selectOption(wrapper, 'staff-select', '陳大文')
  await wrapper.get('[data-testid="problem-input"]').setValue('收銀機黑屏')
}

/** el-select 的下拉挂在 body 上，用 aria-controls 精确取到当前 select 的 listbox */
async function openOptions(
  wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper'],
  testId: string,
) {
  const select = wrapper.get(`[data-testid="${testId}"]`)
  const listId = select.get('[role="combobox"]').attributes('aria-controls')

  await select.find('.el-select__wrapper').trigger('click')
  await flushPromises()

  const list = listId ? document.getElementById(listId) : null

  if (!list) {
    throw new Error(`${testId} dropdown not rendered`)
  }

  return list
}

async function selectOption(
  wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper'],
  testId: string,
  label: string,
) {
  const list = await openOptions(wrapper, testId)
  const option = [...list.querySelectorAll('.el-select-dropdown__item')].find(
    (item) => item.textContent?.includes(label),
  )

  if (!option) {
    throw new Error(`${label} not found in ${testId}`)
  }

  option.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await flushPromises()
}

describe('JobCreateView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'

    vi.mocked(shopsApi.list).mockResolvedValue([
      {
        shopCode: 'SH001',
        clientCode: 'C001',
        clientName: '稻香集團',
        name: '稻香-尖沙咀店',
        nameEn: null,
        address1: null,
        address2: null,
        address3: null,
        contact: null,
        tel: null,
        region: 'HK',
        maActive: true,
      },
    ])
    vi.mocked(staffApi.list).mockResolvedValue([
      {
        staffId: '0001018',
        name: '陳大文',
        nameEn: 'Frankie Chan',
        shortName: null,
        initials: 'FC',
        status: 'R',
      },
    ])
  })

  it('提示这是 Web 专用写接口，App 不得调用', async () => {
    const { wrapper } = await mountForm()

    expect(wrapper.get('[data-testid="web-only-notice"]').text()).toContain(
      'App 端不得呼叫',
    )
  })

  it('必填项未填时提交按钮禁用', async () => {
    const { wrapper } = await mountForm()

    expect(wrapper.get('[data-testid="submit-job"]').attributes('disabled')).toBeDefined()
  })

  it('店铺与员工下拉从接口加载', async () => {
    const { wrapper } = await mountForm()

    const shopOptions = await openOptions(wrapper, 'shop-select')
    expect(shopOptions.textContent).toContain('稻香-尖沙咀店')

    const staffOptions = await openOptions(wrapper, 'staff-select')
    expect(staffOptions.textContent).toContain('陳大文')
  })

  it('必填项失焦后显示行内错误文案', async () => {
    const { wrapper } = await mountForm()

    await wrapper.get('[data-testid="problem-input"]').trigger('blur')
    // el-form-item 的错误提示有 100ms 防抖，等它落到 DOM 上
    await new Promise((resolve) => setTimeout(resolve, 150))

    expect(wrapper.text()).toContain('此欄為必填')
  })

  it('填完必填项后提交，创建工单并跳转详情', async () => {
    vi.mocked(jobsApi.create).mockResolvedValue(createdJob)
    const { wrapper, router } = await mountForm()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(jobsApi.create).toHaveBeenCalledWith({
      clientCode: 'SH001',
      jobType: 'SC',
      actionType: 'ON',
      assigneeId: '0001018',
      urgent: false,
      problem: '收銀機黑屏',
      contact: undefined,
      tel: undefined,
      expectedArriveAt: undefined,
    })
    expect(router.currentRoute.value.name).toBe('job-detail')
    expect(router.currentRoute.value.params.jobId).toBe('2612-01024')
  })

  it('创建失败时显示错误提示', async () => {
    vi.mocked(jobsApi.create).mockRejectedValue(new ApiError(404103, 'client'))
    const { wrapper } = await mountForm()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[data-testid="form-error"]').exists()).toBe(true)
  })
})
