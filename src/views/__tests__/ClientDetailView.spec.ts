import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { clientsApi } from '@/api/clients'
import { ApiError } from '@/api/http'
import type { ClientDetail, ClientSummary } from '@/types/client'
import type { ClientHardware } from '@/types/hardware'
import ClientDetailView from '../ClientDetailView.vue'

vi.mock('@/api/clients', () => ({
  clientsApi: {
    list: vi.fn<() => Promise<ClientSummary[]>>(),
    get: vi.fn<() => Promise<ClientDetail>>(),
    listHardware: vi.fn<() => Promise<ClientHardware>>(),
  },
}))

const detail: ClientDetail = {
  clientCode: 'C001',
  name: '稻香-尖沙咀店',
  nameEn: 'Rice Grain Restaurant - Tsim Sha Tsui',
  company: '稻香集團',
  chainCode: 'TAO-HS',
  address: '香港尖沙咀彌敦道63號',
  contact: '陳生',
  tel: '+852 2123 4567',
  fax: '+852 2123 4568',
  email: 'tst@ricegrain.example',
  region: 'HK',
  lat: 22.2988,
  lng: 114.1722,
  maActive: true,
  deviceCount: 1,
  warrantyStart: '2026-01-01T00:00:00.000Z',
  warrantyEnd: '2027-12-31T00:00:00.000Z',
  remote: {
    broadbandCompany: 'HKT',
    broadbandExpiry: '2027-03-31T00:00:00.000Z',
    fixedIp: true,
    currentIp: '112.120.34.30',
    method1: 'TeamViewer',
    port1: 5938,
    method2: 'AnyDesk',
    port2: 7070,
    contact: '陳生 / +852 9123 4567',
    remark: 'XT800: 9958109\ntv: 350669769',
    updatedAt: '2026-09-23T09:17:13.000Z',
  },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const hardware: ClientHardware = {
  client: { clientCode: 'C001', name: '稻香-尖沙咀店' },
  hardware: [
    {
      id: 'DEV-C001-01',
      sn: 'PP975500W003260043',
      model: {
        code: 'PP-9755W',
        nameZh: '15.6 吋輕觸電腦',
        nameEn: 'FEC PP-9755W 15.6-inch Terminal',
        brand: 'FEC',
      },
      equipmentType: {
        code: 'TOUCH_PC',
        nameZh: '輕觸電腦',
        nameEn: 'Touch Terminal',
      },
      warrantyScope: 'PARTS_AND_LABOUR',
      equipmentStatus: 'CUSTOMER',
      warrantyEnd: '2027-12-31T00:00:00.000Z',
      location: '前台收銀位',
    },
  ],
}

async function mountDetail(tab?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/clients',
        name: 'client-list',
        component: { template: '<div />' },
      },
      {
        path: '/clients/:clientCode',
        name: 'client-detail',
        component: { template: '<div />' },
      },
      {
        path: '/clients/:clientCode/hardware',
        redirect: (to) => ({
          name: 'client-detail',
          params: { clientCode: to.params.clientCode },
          query: { tab: 'hardware' },
        }),
      },
    ],
  })
  await router.push(
    tab ? `/clients/C001?tab=${tab}` : '/clients/C001',
  )
  await router.isReady()

  const wrapper = mount(ClientDetailView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return { wrapper, router }
}

describe('ClientDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(clientsApi.get).mockResolvedValue(detail)
    vi.mocked(clientsApi.listHardware).mockResolvedValue(hardware)
  })

  it('默认显示基本资料：名称、公司、联络方式', async () => {
    const { wrapper } = await mountDetail()

    expect(wrapper.get('[data-testid="client-name"]').text()).toBe(
      '稻香-尖沙咀店',
    )

    const panel = wrapper.get('[data-testid="panel-basic"]')
    expect(panel.text()).toContain('稻香集團')
    expect(panel.text()).toContain('TAO-HS')
    expect(panel.text()).toContain('+852 2123 4567')
    expect(panel.text()).toContain('tst@ricegrain.example')
  })

  it('切到保养页显示合约状态与起止日期', async () => {
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-testid="tab-warranty"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-warranty"]')
    expect(panel.text()).toContain('有')
    expect(panel.text()).toContain('有效')
    expect(panel.text()).toContain('開始日期')
  })

  it('切到硬件页显示该客户的设备卡片', async () => {
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-testid="tab-hardware"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-hardware"]')
    expect(panel.text()).toContain('輕觸電腦')
    expect(panel.text()).toContain('PP975500W003260043')
  })

  it('切到远程资料页显示 IP、远程方式与备注', async () => {
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-testid="tab-remote"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-remote"]')
    expect(panel.text()).toContain('HKT')
    expect(panel.text()).toContain('112.120.34.30')
    expect(panel.text()).toContain('TeamViewer')
    expect(panel.text()).toContain('5938')
    expect(wrapper.get('[data-testid="remote-remark"]').text()).toContain(
      'XT800: 9958109',
    )
  })

  it('支持通过 ?tab= 直接打开指定页签', async () => {
    const { wrapper } = await mountDetail('remote')

    expect(wrapper.find('[data-testid="panel-remote"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="panel-basic"]').exists()).toBe(false)
  })

  it('客户不存在（404103）时显示「客戶不存在」', async () => {
    vi.mocked(clientsApi.get).mockRejectedValue(
      new ApiError(404103, 'not found'),
    )

    const { wrapper } = await mountDetail()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error"]').text()).toContain('客戶不存在')
  })
})
