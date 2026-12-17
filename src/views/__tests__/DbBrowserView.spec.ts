import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { databaseApi } from '@/api/database'
import { ApiError } from '@/api/http'
import type { DbColumn, DbTable, DbTablePage } from '@/types/database'
import DbBrowserView from '../DbBrowserView.vue'

vi.mock('@/api/database', () => ({
  databaseApi: {
    tables: vi.fn<() => Promise<DbTable[]>>(),
    rows: vi.fn<
      (table: string, params: { limit: number; offset: number }) => Promise<DbTablePage>
    >(),
  },
}))

const columns: DbColumn[] = [
  { name: 'staffId', dataType: 'text', nullable: false, primaryKey: true },
  { name: 'active', dataType: 'boolean', nullable: false, primaryKey: false },
]

const staffTable: DbTable = {
  name: 'li_staff',
  comment: '员工（现场支援工程师）',
  rowCount: 2,
  columns,
}
const jobTable: DbTable = {
  name: 'li_job',
  comment: null,
  rowCount: 0,
  columns: [{ name: 'jobId', dataType: 'text', nullable: false, primaryKey: true }],
}

const staffPage: DbTablePage = {
  table: 'li_staff',
  columns,
  rows: [
    { staffId: 'S001', active: true },
    { staffId: null, active: false },
  ],
  total: 2,
  limit: 50,
  offset: 0,
}

const jobPage: DbTablePage = {
  table: 'li_job',
  columns: jobTable.columns,
  rows: [],
  total: 0,
  limit: 50,
  offset: 0,
}

function mountView() {
  return mount(DbBrowserView, {
    global: { plugins: [i18n] },
  })
}

describe('DbBrowserView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(databaseApi.tables).mockResolvedValue([staffTable, jobTable])
    vi.mocked(databaseApi.rows).mockImplementation((table) =>
      Promise.resolve(table === 'li_staff' ? staffPage : jobPage),
    )
  })

  it('列出所有表，并只加载当前表的首屏数据', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="db-table-li_staff"]').text()).toContain('li_staff')
    expect(wrapper.find('[data-testid="db-table-li_job"]').exists()).toBe(true)
    expect(databaseApi.rows).toHaveBeenCalledTimes(1)
    expect(databaseApi.rows).toHaveBeenCalledWith('li_staff', {
      limit: 50,
      offset: 0,
    })

    const table = wrapper.get('[data-testid="db-table"]')
    expect(table.text()).toContain('S001')
    expect(table.text()).toContain('true')
    expect(table.text()).toContain('NULL')
    expect(wrapper.text()).toContain('员工（现场支援工程师）')
  })

  it('切换到另一张表时加载该表数据，空表显示空态', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-testid="db-table-li_job"]').trigger('click')
    await flushPromises()

    expect(databaseApi.rows).toHaveBeenLastCalledWith('li_job', {
      limit: 50,
      offset: 0,
    })
    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })

  it('按表名搜索时只保留匹配的表', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-testid="db-search"]').setValue('job')
    await flushPromises()

    expect(wrapper.find('[data-testid="db-table-li_job"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="db-table-li_staff"]').exists()).toBe(false)
  })

  it('没有匹配的表时显示空态', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-testid="db-search"]').setValue('nothing')
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })

  it('接口报错时显示本地化错误与重试', async () => {
    vi.mocked(databaseApi.tables).mockRejectedValue(new ApiError(403100, 'disabled'))

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error"]').text()).toContain('沒有權限')
  })
})
