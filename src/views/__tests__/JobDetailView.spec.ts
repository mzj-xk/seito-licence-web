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
import JobDetailView from '../JobDetailView.vue'

vi.mock('@/api/jobs', () => ({
  jobsApi: {
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    update: vi.fn<() => Promise<JobDetail>>(),
    reassign: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
  },
}))

vi.mock('@/api/shops', () => ({
  shopsApi: {
    list: vi.fn<() => Promise<unknown[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    hardware: vi.fn<() => Promise<unknown>>(),
    records: vi.fn<() => Promise<unknown[]>>(),
  },
}))

vi.mock('@/api/staff', () => ({
  staffApi: { list: vi.fn<() => Promise<StaffSummary[]>>() },
}))

const openJob: JobDetail = {
  jobId: '2612-01001',
  jobNo: '2612-01001',
  jobType: 'SC',
  actionType: 'ON',
  category: 'booked_today',
  shop: {
    shopCode: 'SH001',
    name: '稻香-尖沙咀店',
    address1: '香港尖沙咀彌敦道63號',
    address2: null,
    address3: null,
    contact: '陳生',
    tel: '+852 2123 4567',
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
  problem: '收銀機無法開機',
  status: 'OPEN',
  myStatus: 'pending',
  priority: 'NORMAL',
  updatedAt: '2026-12-15T02:00:00.000Z',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: '2026-12-15T09:00:00.000Z',
  bookingStartInMin: 45,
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

const staffList: StaffSummary[] = [
  {
    staffId: '0001018',
    name: '陳大文',
    nameEn: 'Frankie Chan',
    shortName: null,
    initials: 'FC',
    status: 'R',
  },
  {
    staffId: '0001234',
    name: '李小明',
    nameEn: 'Ming Lee',
    shortName: null,
    initials: 'ML',
    status: 'R',
  },
]

async function mountDetail(job: JobDetail) {
  vi.mocked(jobsApi.get).mockResolvedValue(job)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/jobs', name: 'job-list', component: { template: '<div />' } },
      {
        path: '/jobs/:jobId',
        name: 'job-detail',
        component: { template: '<div />' },
      },
      {
        path: '/hardware/:sn',
        name: 'hardware-detail',
        component: { template: '<div />' },
      },
      {
        path: '/records/:srNo',
        name: 'record-detail',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(`/jobs/${job.jobId}`)
  await router.isReady()

  const wrapper = mount(JobDetailView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return { wrapper, router }
}

describe('JobDetailView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(staffApi.list).mockResolvedValue(staffList)
    vi.mocked(shopsApi.hardware).mockResolvedValue({
      shop: {
        shopCode: 'SH001',
        name: '稻香-尖沙咀店',
        client: { clientCode: 'C001', name: '稻香集團' },
      },
      hardware: [],
      total: 0,
    })
    vi.mocked(shopsApi.records).mockResolvedValue([])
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
  })

  it('展示状态，操作收在「更多操作」菜单里', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('開放中')
    expect(wrapper.find('[data-testid="job-actions-trigger"]').exists()).toBe(
      true,
    )
    expect(wrapper.find('[data-testid="follow-up-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="close-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
  })

  it('负责人显示为「工号-姓名」', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.get('[data-testid="job-assignee"]').text()).toBe(
      '0001018 - 陳大文',
    )
  })

  it('点「标记跟进」先弹确认框，未确认前不调用接口', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="follow-up-job"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="confirm-text"]').text()).toContain('跟進中')
    expect(jobsApi.updateStatus).not.toHaveBeenCalled()
  })

  it('确认后调用接口并更新状态与菜单项', async () => {
    vi.mocked(jobsApi.updateStatus).mockResolvedValue({
      ...openJob,
      status: 'FOLLOWING',
    })

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="follow-up-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(jobsApi.updateStatus).toHaveBeenCalledWith('2612-01001', 'FOLLOWING')
    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('跟進中')
    expect(wrapper.find('[data-testid="follow-up-job"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(true)
  })

  it('确认框点「取消」不调用接口、状态不变', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="close-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-cancel"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
    expect(jobsApi.updateStatus).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('開放中')
  })

  it('已关闭工单只提供重新开启', async () => {
    const { wrapper } = await mountDetail({ ...openJob, status: 'CLOSED' })

    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('已關閉')
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="close-job"]').exists()).toBe(false)
  })

  it('状态变更失败时展示错误提示', async () => {
    vi.mocked(jobsApi.updateStatus).mockRejectedValue(
      new ApiError(404100, 'job not found'),
    )

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="close-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="action-error"]').exists()).toBe(true)
  })

  it('详情页有「改派」按钮，点击弹出对话框', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.find('[data-testid="reassign-job"]').exists()).toBe(true)

    await wrapper.get('[data-testid="reassign-job"]').trigger('click')
    await flushPromises()

    const dialog = wrapper.get('[data-testid="reassign-dialog"]')
    expect(dialog.isVisible()).toBe(true)
    expect(dialog.text()).toContain('目前負責人：0001018 - 陳大文')
    expect(
      wrapper.get('[data-testid="reassign-confirm"]').attributes('disabled'),
    ).toBeDefined()

    await wrapper.get('[data-testid="reassign-cancel"]').trigger('click')
    await flushPromises()

    // el-dialog 关闭后保留 DOM，但外层 overlay 会变成 display:none
    const overlay = wrapper
      .get('[data-testid="reassign-dialog"]')
      .element.closest('.el-overlay')
    expect(overlay?.getAttribute('style')).toContain('display: none')
  })

  it('改派下拉排除当前负责人', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="reassign-job"]').trigger('click')
    await flushPromises()

    const select = wrapper.get('[data-testid="reassign-select"]')
    const listId = select.get('[role="combobox"]').attributes('aria-controls')

    await select.find('.el-select__wrapper').trigger('click')
    await flushPromises()

    const list = listId ? document.getElementById(listId) : null
    expect(list).not.toBeNull()

    const labels = [
      ...(list?.querySelectorAll('.el-select-dropdown__item') ?? []),
    ].map((item) => item.textContent ?? '')

    expect(labels.some((label) => label.includes('0001018'))).toBe(false)
    expect(labels.some((label) => label.includes('0001234'))).toBe(true)
  })

  it('工单详情带店舖硬件分页，点击卡片进入硬件详情', async () => {
    vi.mocked(shopsApi.hardware).mockResolvedValue({
      shop: {
        shopCode: 'SH001',
        name: '稻香-尖沙咀店',
        client: { clientCode: 'C001', name: '稻香集團' },
      },
      hardware: [
        {
          id: 'ITEM01',
          sn: 'PP975500W003260043',
          model: {
            code: 'PP-9755W',
            nameZh: '15.6 吋輕觸電腦',
            nameEn: 'FEC PP-9755W 15.6-inch Terminal',
            brand: 'FEC',
          },
          equipmentType: { code: 'TOUCH_PC', nameZh: '輕觸電腦', nameEn: null },
          equipmentStatus: 'CUSTOMER',
          status: 'IN_USE',
          warrantyScope: 'PARTS_AND_LABOUR',
          warrantyStart: null,
          warrantyEnd: null,
          currentWarrantyScope: null,
          currentWarrantyStart: null,
          currentWarrantyEnd: null,
          deliveredAt: null,
          startUseDate: null,
          location: null,
          locationAdditional: null,
          remark: null,
        },
      ],
      total: 1,
    })

    const { wrapper, router } = await mountDetail(openJob)

    const card = wrapper.get('[data-testid="hw-PP975500W003260043"]')
    expect(card.text()).toContain('輕觸電腦')
    expect(card.text()).toContain('人工及零件')
    expect(card.text()).toContain('SN: PP975500W003260043')

    await card.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('hardware-detail')
    expect(router.currentRoute.value.params.sn).toBe('PP975500W003260043')
  })

  it('维修记录分页默认现场，切到遥控按 RM 重新拉取', async () => {
    vi.mocked(shopsApi.records).mockResolvedValue([
      {
        srNo: 'SR240622',
        type: 'SR',
        repairedAt: '2025-05-13T09:36:56.572Z',
        arrivedAt: null,
        departedAt: null,
        jobNo: '2505-00691',
        staffId: '0022745',
        deviceCount: 2,
        problem: 'Printing fuzzy',
        problemSet: 'Printer Problem',
        problemCause: 'Others Support',
        remark: null,
      },
    ])

    const { wrapper } = await mountDetail(openJob)
    await flushPromises()

    expect(shopsApi.records).toHaveBeenCalledWith('SH001', 'SR', 10)
    expect(wrapper.get('[data-testid="records-table"]').text()).toContain(
      'SR240622',
    )

    const items = wrapper.findAll('[data-testid="records-type"] .el-segmented__item')
    await items[1]!.find('input').setValue(true)
    await flushPromises()

    expect(shopsApi.records).toHaveBeenLastCalledWith('SH001', 'RM', 10)
  })

  it('点击维修记录进入只读详情', async () => {
    vi.mocked(shopsApi.records).mockResolvedValue([
      {
        srNo: 'SR240622',
        type: 'SR',
        repairedAt: '2025-05-13T09:36:56.572Z',
        arrivedAt: null,
        departedAt: null,
        jobNo: '2505-00691',
        staffId: '0022745',
        deviceCount: 1,
        problem: 'Printing fuzzy',
        problemSet: 'Printer Problem',
        problemCause: 'Others Support',
        remark: null,
      },
    ])

    const { wrapper, router } = await mountDetail(openJob)
    await flushPromises()

    await wrapper.get('[data-testid="records-table"] tbody tr').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('record-detail')
    expect(router.currentRoute.value.params.srNo).toBe('SR240622')
  })

  it('点「编辑」进入表单，取消后回到展示态', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="edit-shop"]').exists()).toBe(true)

    await wrapper.get('[data-testid="cancel-edit"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(false)
  })

  it('保存修改调用接口并刷新展示内容', async () => {
    vi.mocked(jobsApi.update).mockResolvedValue({
      ...openJob,
      problem: '新的報修問題',
      shop: { ...openJob.shop, contact: '陳太', tel: '+852 9000 0000' },
    })

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()

    await wrapper.get('[data-testid="edit-problem"]').setValue('新的報修問題')
    await wrapper.get('[data-testid="edit-contact"]').setValue('陳太')
    await wrapper.get('[data-testid="edit-tel"]').setValue('+852 9000 0000')
    await wrapper.get('[data-testid="job-edit-form"]').trigger('submit')
    await flushPromises()

    expect(jobsApi.update).toHaveBeenCalledWith(
      '2612-01001',
      expect.objectContaining({
        clientCode: 'SH001',
        jobType: 'SC',
        actionType: 'ON',
        problem: '新的報修問題',
        contact: '陳太',
        tel: '+852 9000 0000',
        urgent: false,
        expectedArriveAt: expect.any(String),
      }),
    )
    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="job-problem"]').text()).toBe(
      '新的報修問題',
    )
  })

  it('报修问题清空后保存先校验，不调用接口', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="edit-problem"]').setValue('')
    await wrapper.get('[data-testid="job-edit-form"]').trigger('submit')
    await flushPromises()
    // el-form-item 的错误提示有 100ms 防抖，等它落到 DOM 上
    await new Promise((resolve) => setTimeout(resolve, 150))

    expect(jobsApi.update).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('此欄為必填')
  })

  it('确认改派调用接口并刷新负责人', async () => {
    vi.mocked(jobsApi.reassign).mockResolvedValue({
      ...openJob,
      assignee: {
        ...openJob.assignee,
        staffId: '0001234',
        name: '李小明',
        nameEn: 'Ming Lee',
        initials: 'ML',
      },
    })

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="reassign-job"]').trigger('click')
    await flushPromises()

    const select = wrapper.get('[data-testid="reassign-select"]')
    const listId = select.get('[role="combobox"]').attributes('aria-controls')
    await select.find('.el-select__wrapper').trigger('click')
    await flushPromises()

    const list = listId ? document.getElementById(listId) : null
    const option = [...(list?.querySelectorAll('.el-select-dropdown__item') ?? [])].find(
      (item) => item.textContent?.includes('0001234'),
    )
    expect(option).toBeTruthy()
    option?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    await wrapper.get('[data-testid="reassign-confirm"]').trigger('click')
    await flushPromises()

    expect(jobsApi.reassign).toHaveBeenCalledWith('2612-01001', '0001234')
    expect(wrapper.get('[data-testid="job-assignee"]').text()).toContain(
      '0001234 - 李小明',
    )
  })
})
