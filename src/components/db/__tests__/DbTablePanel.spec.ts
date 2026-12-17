import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { databaseApi } from '@/api/database'
import type { DbTable, DbTablePage } from '@/types/database'
import DbTablePanel from '../DbTablePanel.vue'

vi.mock('@/api/database', () => ({
  databaseApi: {
    tables: vi.fn<() => Promise<DbTable[]>>(),
    rows: vi.fn<
      (table: string, params: { limit: number; offset: number }) => Promise<DbTablePage>
    >(),
  },
}))

const table: DbTable = {
  name: 'li_job',
  comment: '工单（现场支援 / 远程支援的派工单）',
  rowCount: 120,
  columns: [
    { name: 'jobId', dataType: 'text', nullable: false, primaryKey: true },
    { name: 'problem', dataType: 'text', nullable: true, primaryKey: false },
  ],
}

function page(offset: number): DbTablePage {
  return {
    table: 'li_job',
    columns: table.columns,
    rows: [{ jobId: `J2026-${offset}`, problem: null }],
    total: 120,
    limit: 50,
    offset,
  }
}

describe('DbTablePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(databaseApi.rows).mockImplementation((_table, params) =>
      Promise.resolve(page(params.offset)),
    )
  })

  it('显示表用途与列名、数据类型、主键标记', async () => {
    const wrapper = mount(DbTablePanel, {
      props: { table },
      global: { plugins: [i18n] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('工单（现场支援 / 远程支援的派工单）')

    const text = wrapper.get('[data-testid="db-table"]').text()
    expect(text).toContain('jobId')
    expect(text).toContain('text')
    expect(text).toContain('PK')
    expect(text).toContain('problem')
  })

  it('翻页时按新偏移量重新加载', async () => {
    const wrapper = mount(DbTablePanel, {
      props: { table },
      global: { plugins: [i18n] },
    })
    await flushPromises()

    await wrapper.get('.btn-next').trigger('click')
    await flushPromises()

    expect(databaseApi.rows).toHaveBeenLastCalledWith('li_job', {
      limit: 50,
      offset: 50,
    })
  })

  it('刷新按钮重新加载当前页', async () => {
    const wrapper = mount(DbTablePanel, {
      props: { table },
      global: { plugins: [i18n] },
    })
    await flushPromises()
    vi.mocked(databaseApi.rows).mockClear()

    await wrapper.get('[data-testid="db-refresh"]').trigger('click')
    await flushPromises()

    expect(databaseApi.rows).toHaveBeenCalledWith('li_job', {
      limit: 50,
      offset: 0,
    })
  })
})
