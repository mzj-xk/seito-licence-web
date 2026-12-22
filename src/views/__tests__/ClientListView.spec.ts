import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { clientsApi } from '@/api/clients'
import { shopsApi } from '@/api/shops'
import { ApiError } from '@/api/http'
import type { ClientSummary } from '@/types/client'
import type { ShopSummary } from '@/types/shop'
import ClientListView from '../ClientListView.vue'

vi.mock('@/api/clients', () => ({
  clientsApi: {
    list: vi.fn<() => Promise<ClientSummary[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    shops: vi.fn<() => Promise<unknown[]>>(),
  },
}))

vi.mock('@/api/shops', () => ({
  shopsApi: {
    list: vi.fn<() => Promise<ShopSummary[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    hardware: vi.fn<() => Promise<unknown>>(),
  },
}))

const shop: ShopSummary = {
  shopCode: 'SH001',
  clientCode: 'C001',
  clientName: '稻香集團',
  name: '稻香-尖沙咀店',
  nameEn: 'Rice Grain Restaurant - Tsim Sha Tsui',
  address1: '香港尖沙咀彌敦道63號',
  address2: null,
  address3: null,
  contact: '陳生',
  tel: '+852 2123 4567',
  region: 'HK',
  maActive: true,
}

const client: ClientSummary = {
  clientCode: 'C001',
  name: '稻香集團',
  nameEn: 'Rice Grain Group',
  chainCode: 'TAO-HS',
  chainName: '稻香集團',
  tel: '+852 2123 4500',
  email: 'group@ricegrain.example',
  region: 'HK',
  maActive: true,
  shopCount: 2,
}

function mountList() {
  return mount(ClientListView, {
    global: {
      plugins: [i18n],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

/** el-segmented 的选项是 label + 隐藏 radio，要点 radio 才会切换 */
async function selectMode(
  wrapper: ReturnType<typeof mountList>,
  value: string,
) {
  const item = wrapper
    .findAll('.el-segmented__item')
    .find((el) => el.find(`[data-testid="mode-${value}"]`).exists())

  if (!item) {
    throw new Error(`mode ${value} not found`)
  }

  await item.get('input').setValue(true)
  await flushPromises()
}

describe('ClientListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(clientsApi.list).mockResolvedValue([client])
    vi.mocked(shopsApi.list).mockResolvedValue([shop])
  })

  it('渲染客户行：名称、连锁、门店数', async () => {
    const wrapper = mountList()
    await flushPromises()

    const row = wrapper.get('[data-testid="client-C001"]')
    expect(row.text()).toContain('稻香集團')
    expect(row.text()).toContain('稻香集團')
    expect(row.text()).toContain('2 家門店')
  })

  it('「查看門店」链到该客户资料页', async () => {
    const wrapper = mountList()
    await flushPromises()

    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find((item) => item.text() === '查看門店')

    expect(link?.props('to')).toEqual({
      name: 'client-detail',
      params: { clientCode: 'C001' },
    })
  })

  it('搜索框输入后按关键字重新加载', async () => {
    const wrapper = mountList()
    await flushPromises()
    vi.mocked(clientsApi.list).mockClear()

    await wrapper.get('[data-testid="client-search"]').setValue('稻香')
    await new Promise((resolve) => setTimeout(resolve, 350))

    expect(clientsApi.list).toHaveBeenCalledWith('稻香')
  })

  it('切换到门店模式显示门店卡片并链到门店详情', async () => {
    const wrapper = mountList()
    await flushPromises()

    await selectMode(wrapper, 'shops')

    const row = wrapper.get('[data-testid="shop-SH001"]')
    expect(row.text()).toContain('稻香-尖沙咀店')
    expect(row.text()).toContain('稻香集團')

    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find((item) => item.text() === '查看門店')

    expect(link?.props('to')).toEqual({
      name: 'shop-detail',
      params: { shopCode: 'SH001' },
    })
  })

  it('没有客户时显示空态', async () => {
    vi.mocked(clientsApi.list).mockResolvedValue([])

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })

  it('接口报错时显示本地化错误与重试', async () => {
    vi.mocked(clientsApi.list).mockRejectedValue(new ApiError(500100, 'boom'))

    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error"]').text()).toContain('服務異常')
  })
})
