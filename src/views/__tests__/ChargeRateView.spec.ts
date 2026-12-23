import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { ApiError } from '@/api/http'
import { chargeRateApi } from '@/api/charge-rate'
import type { ChargeRate } from '@/types/charge-rate'
import ChargeRateView from '../ChargeRateView.vue'

vi.mock('@/api/charge-rate', () => ({
  chargeRateApi: {
    list: vi.fn<() => Promise<ChargeRate[]>>(),
  },
}))

const rates: ChargeRate[] = [
  {
    id: '1',
    region: 'CN',
    currency: 'CNY',
    category: 'ON_SITE_LABOR',
    timeBand: 'OFFICE',
    area: 'CORE4',
    deviceClass: null,
    unit: 'HOUR',
    amount: 450,
    minQty: 2,
    minAmount: null,
    note: '深圳/广州/上海/北京',
    effectiveFrom: '2018-01-01',
  },
  {
    id: '2',
    region: 'CN',
    currency: 'CNY',
    category: 'PARTS_SURCHARGE',
    timeBand: null,
    area: null,
    deviceClass: null,
    unit: 'PERCENT',
    amount: 30,
    minQty: null,
    minAmount: null,
    note: null,
    effectiveFrom: '2018-01-01',
  },
]

function mountView() {
  return mount(ChargeRateView, {
    global: { plugins: [i18n] },
  })
}

describe('ChargeRateView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(chargeRateApi.list).mockResolvedValue(rates)
  })

  it('按价目表顺序渲染行，并翻译类别与时段', async () => {
    const wrapper = mountView()
    await flushPromises()

    const rows = wrapper.findAll('.el-table__body tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.text()).toContain('現場維修人工費')
    expect(rows[0]?.text()).toContain('辦公時間')
    expect(rows[1]?.text()).toContain('零件加價')
  })

  it('百分比类显示为 30%，不套货币格式', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('30%')
  })

  it('最低收费按小时数显示', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('最少 2 小時')
  })

  it('接口失败时展示错误态并可重试', async () => {
    vi.mocked(chargeRateApi.list).mockRejectedValue(new ApiError(500100, 'boom'))

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)

    vi.mocked(chargeRateApi.list).mockResolvedValue(rates)
    await wrapper.find('[data-testid="error"] button').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="charge-rate-table"]').exists()).toBe(true)
  })

  it('按类别筛选只保留该类别的行', async () => {
    const wrapper = mountView()
    await flushPromises()

    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    await selects[1]?.vm.$emit('update:modelValue', 'PARTS_SURCHARGE')
    await flushPromises()

    const rows = wrapper.findAll('.el-table__body tbody tr')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.text()).toContain('零件加價')
  })

  it('没有数据时显示空态', async () => {
    vi.mocked(chargeRateApi.list).mockResolvedValue([])

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })
})
