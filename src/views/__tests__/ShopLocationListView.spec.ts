import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { ApiError } from '@/api/http'
import { shopLocationsApi } from '@/api/shop-locations'
import type { ShopLocationRow } from '@/types/shop'
import ShopLocationListView from '../ShopLocationListView.vue'

vi.mock('@/api/shop-locations', () => ({
  shopLocationsApi: {
    list: vi.fn<() => Promise<ShopLocationRow[]>>(),
  },
}))

const locations: ShopLocationRow[] = [
  {
    shopCode: 'S93002',
    shopName: '海底捞天河汽车客运站店',
    address: '广州市天河区天河汽车客运站',
    lat: 23.121108,
    lng: 113.405504,
    coordSystem: 'GCJ02',
    accuracy: '兴趣点',
    addressHash: 'a'.repeat(64),
    updatedAt: '2026-12-23T08:00:00.000Z',
  },
]

function mountView() {
  return mount(ShopLocationListView, {
    global: {
      plugins: [i18n],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
}

describe('ShopLocationListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(shopLocationsApi.list).mockResolvedValue(locations)
  })

  it('渲染门店坐标行：编号、名称、地址、六位小数坐标', async () => {
    const wrapper = mountView()
    await flushPromises()

    const rows = wrapper.findAll('.el-table__body tbody tr')
    expect(rows).toHaveLength(1)
    const text = rows[0]?.text() ?? ''
    expect(text).toContain('S93002')
    expect(text).toContain('海底捞天河汽车客运站店')
    expect(text).toContain('广州市天河区天河汽车客运站')
    expect(text).toContain('23.121108')
    expect(text).toContain('113.405504')
    expect(text).toContain('GCJ02')
  })

  it('顶部显示行数', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="row-count"]').text()).toBe('1')
  })

  it('接口失败时展示错误态并可重试', async () => {
    vi.mocked(shopLocationsApi.list).mockRejectedValue(
      new ApiError(500100, 'boom'),
    )

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)

    vi.mocked(shopLocationsApi.list).mockResolvedValue(locations)
    await wrapper.find('[data-testid="error"] button').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="shop-location-table"]').exists()).toBe(
      true,
    )
  })

  it('没有缓存数据时显示空态', async () => {
    vi.mocked(shopLocationsApi.list).mockResolvedValue([])

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })
})
