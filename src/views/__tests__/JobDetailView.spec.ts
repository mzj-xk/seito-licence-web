import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { jobsApi } from '@/api/jobs'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { ApiError } from '@/api/http'
import type { JobDetail } from '@/types/job'
import JobDetailView from '../JobDetailView.vue'

vi.mock('@/api/jobs', () => ({
  jobsApi: {
    get: vi.fn<() => Promise<JobDetail>>(),
    create: vi.fn<() => Promise<JobDetail>>(),
    update: vi.fn<() => Promise<JobDetail>>(),
    updateStatus: vi.fn<() => Promise<JobDetail>>(),
  },
}))

vi.mock('@/api/shops', () => ({
  shopsApi: {
    list: vi.fn<() => Promise<unknown[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    hardware: vi.fn<() => Promise<unknown>>(),
  },
}))

vi.mock('@/api/staff', () => ({
  staffApi: { list: vi.fn<() => Promise<unknown[]>>() },
}))

vi.mock('@/api/realtime', () => ({
  connectRealtime: vi.fn<() => { disconnect: () => void }>(() => ({
    disconnect: vi.fn<() => void>(),
  })),
}))

const openJob: JobDetail = {
  jobId: 'J2026-1001',
  jobNo: '2612-01001',
  category: 'booked_today',
  shop: {
    shopCode: 'SH001',
    clientCode: 'C001',
    name: '稻香-尖沙咀店',
    address: '香港尖沙咀彌敦道63號',
    contact: '陳生',
    tel: '+852 2123 4567',
    region: 'HK',
    lat: 22.3,
    lng: 114.1,
  },
  client: { clientCode: 'C001', name: '稻香集團' },
  assignee: {
    staffId: '1000001',
    name: '陳大文',
    nameEn: 'Frankie Chan',
    position: '現場支援工程師',
    initials: 'FC',
  },
  problem: '收銀機無法開機',
  status: 'OPEN',
  myStatus: 'pending',
  updatedAt: '2026-12-15T02:00:00.000Z',
  createdAt: '2026-12-15T01:00:00.000Z',
  expectedArriveAt: '2026-12-15T09:00:00.000Z',
  bookingStartInMin: 45,
  distanceHintM: null,
  maintenanceType: null,
  maintenanceNote: null,
  maintenanceAt: null,
}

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
    vi.mocked(shopsApi.list).mockResolvedValue([
      {
        shopCode: 'SH001',
        clientCode: 'C001',
        clientName: '稻香集團',
        name: '稻香-尖沙咀店',
        nameEn: null,
        address: null,
        contact: null,
        tel: null,
        region: 'HK',
        maActive: true,
      },
    ])
    vi.mocked(staffApi.list).mockResolvedValue([
      {
        staffId: '1000001',
        name: '陳大文',
        nameEn: 'Frankie Chan',
        position: '現場支援工程師',
        initials: 'FC',
      },
    ])
  })

  it('展示状态，操作收在「更多操作」菜单里', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('開放中')
    expect(wrapper.find('[data-testid="job-actions-trigger"]').exists()).toBe(
      true,
    )
    expect(wrapper.find('[data-testid="complete-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="cancel-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
  })

  it('负责人显示为「工号-姓名」', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.get('[data-testid="job-assignee"]').text()).toBe(
      '1000001 - 陳大文',
    )
  })

  it('点「标记完成」先弹确认框，未确认前不调用接口', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="complete-job"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="confirm-text"]').text()).toContain('已完成')
    expect(jobsApi.updateStatus).not.toHaveBeenCalled()
  })

  it('确认后调用接口并更新状态与菜单项', async () => {
    vi.mocked(jobsApi.updateStatus).mockResolvedValue({
      ...openJob,
      status: 'COMPLETED',
      myStatus: 'completed',
    })

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="complete-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(jobsApi.updateStatus).toHaveBeenCalledWith('J2026-1001', 'COMPLETED')
    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('已完成')
    expect(wrapper.find('[data-testid="complete-job"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(true)
  })

  it('确认框点「取消」不调用接口、状态不变', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="cancel-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-cancel"]').trigger('click')

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(false)
    expect(jobsApi.updateStatus).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('開放中')
  })

  it('已完成工单只提供重新开启', async () => {
    const { wrapper } = await mountDetail({ ...openJob, status: 'COMPLETED' })

    expect(wrapper.get('[data-testid="job-status"]').text()).toBe('已完成')
    expect(wrapper.find('[data-testid="reopen-job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="complete-job"]').exists()).toBe(false)
  })

  it('状态变更失败时展示错误提示', async () => {
    vi.mocked(jobsApi.updateStatus).mockRejectedValue(
      new ApiError(403102, 'invalid transition'),
    )

    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="cancel-job"]').trigger('click')
    await wrapper.get('[data-testid="confirm-ok"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="action-error"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('目前工單狀態不允許此操作')
  })

  it('详情页有「改派」按钮，点击弹出对话框', async () => {
    const { wrapper } = await mountDetail(openJob)

    expect(wrapper.find('[data-testid="reassign-job"]').exists()).toBe(true)

    await wrapper.get('[data-testid="reassign-job"]').trigger('click')
    await flushPromises()

    const dialog = wrapper.get('[data-testid="reassign-dialog"]')
    expect(dialog.isVisible()).toBe(true)
    expect(dialog.text()).toContain('目前負責人：1000001 - 陳大文')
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
    vi.mocked(staffApi.list).mockResolvedValue([
      {
        staffId: '1000001',
        name: '陳大文',
        nameEn: 'Frankie Chan',
        position: '現場支援工程師',
        initials: 'FC',
      },
      {
        staffId: '1000002',
        name: '李小明',
        nameEn: 'Ming Lee',
        position: '現場支援工程師',
        initials: 'ML',
      },
    ])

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

    expect(labels.some((label) => label.includes('1000001'))).toBe(false)
    expect(labels.some((label) => label.includes('1000002'))).toBe(true)
  })

  it('确认改派调用更新接口并刷新负责人', async () => {
    vi.mocked(staffApi.list).mockResolvedValue([
      {
        staffId: '1000001',
        name: '陳大文',
        nameEn: 'Frankie Chan',
        position: '現場支援工程師',
        initials: 'FC',
      },
      {
        staffId: '1000002',
        name: '李小明',
        nameEn: 'Ming Lee',
        position: '現場支援工程師',
        initials: 'ML',
      },
    ])
    vi.mocked(jobsApi.update).mockResolvedValue({
      ...openJob,
      assignee: {
        ...openJob.assignee,
        staffId: '1000002',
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
      (item) => item.textContent?.includes('1000002'),
    )
    expect(option).toBeTruthy()
    option?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    await wrapper.get('[data-testid="reassign-confirm"]').trigger('click')
    await flushPromises()

    expect(jobsApi.update).toHaveBeenCalledWith('J2026-1001', {
      assigneeId: '1000002',
    })
    expect(wrapper.get('[data-testid="job-assignee"]').text()).toContain(
      '1000002 - 李小明',
    )
  })

  it('编辑模式下隐藏「改派」按钮', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="reassign-job"]').exists()).toBe(false)
  })

  it('点「编辑」进入编辑模式，可取消', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="edit-shop"]').exists()).toBe(true)

    await wrapper.get('[data-testid="cancel-edit"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(false)
  })

  it('保存后调用更新接口并退出编辑模式', async () => {
    const { wrapper } = await mountDetail(openJob)
    vi.mocked(jobsApi.update).mockResolvedValue({
      ...openJob,
      problem: '新的報修問題',
    })

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="edit-problem"]').setValue('新的報修問題')
    await wrapper.get('[data-testid="save-job"]').trigger('submit')
    await flushPromises()

    expect(jobsApi.update).toHaveBeenCalledWith(
      'J2026-1001',
      expect.objectContaining({ problem: '新的報修問題' }),
    )
    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(false)
  })

  it('报修问题清空后保存会先校验，不调用接口', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="edit-problem"]').setValue('')
    await wrapper.get('[data-testid="save-job"]').trigger('submit')
    await flushPromises()
    // el-form-item 的错误提示有 100ms 防抖，等它落到 DOM 上
    await new Promise((resolve) => setTimeout(resolve, 150))

    expect(jobsApi.update).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="job-edit-form"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('此欄為必填')
  })

  it('有未保存修改时取消会先确认', async () => {
    const { wrapper } = await mountDetail(openJob)

    await wrapper.get('[data-testid="edit-job"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="edit-problem"]').setValue('改了')
    await wrapper.get('[data-testid="cancel-edit"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="confirm-dialog"]').exists()).toBe(true)
  })
})
