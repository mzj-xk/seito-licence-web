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
    listHardware: vi.fn<() => Promise<unknown>>(),
  },
}))

const client: ClientSummary = {
  clientCode: 'C001',
  name: '稻香-尖沙咀店',
  address: '香港尖沙咀彌敦道63號',
  contact: '陳生',
  tel: '+852 2123 4567',
  region: 'HK',
  lat: 22.2988,
  lng: 114.1722,
  maActive: true,
  deviceCount: 4,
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

  it('渲染客户行：编号、名称、地区、设备数', async () => {
    const wrapper = mountList()
    await flushPromises()

    const row = wrapper.get('[data-testid="client-C001"]')
    expect(row.text()).toContain('C001')
    expect(row.text()).toContain('稻香-尖沙咀店')
    expect(row.text()).toContain('香港')
    expect(row.text()).toContain('4')
  })

  it('「查看硬體」链到该客户的硬件页', async () => {
    const wrapper = mountList()
    await flushPromises()

    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find((item) => item.text() === '查看硬體')

    expect(link?.props('to')).toEqual({
      name: 'client-hardware',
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
