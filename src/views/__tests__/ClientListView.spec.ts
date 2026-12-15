import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { clientsApi } from '@/api/clients'
import { ApiError } from '@/api/http'
import type { ClientSummary } from '@/types/client'
import ClientListView from '../ClientListView.vue'

vi.mock('@/api/clients', () => ({
  clientsApi: {
    list: vi.fn<() => Promise<ClientSummary[]>>(),
    get: vi.fn<() => Promise<unknown>>(),
    shops: vi.fn<() => Promise<unknown[]>>(),
  },
}))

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

describe('ClientListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(clientsApi.list).mockResolvedValue([client])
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
