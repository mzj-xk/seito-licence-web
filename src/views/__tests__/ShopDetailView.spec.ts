import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { shopsApi } from '@/api/shops'
import { ApiError } from '@/api/http'
import type { ShopHardware } from '@/types/hardware'
import type { ShopDetail } from '@/types/shop'
import ShopDetailView from '../ShopDetailView.vue'

vi.mock('@/api/shops', () => ({
  shopsApi: {
    get: vi.fn<() => Promise<ShopDetail>>(),
    hardware: vi.fn<() => Promise<ShopHardware>>(),
  },
}))

const detail: ShopDetail = {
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
  client: { clientCode: 'C001', name: '稻香集團' },
  lat: 22.2988,
  lng: 114.1722,
  coordSystem: 'GCJ02',
  broadbandCompany: 'HKT',
  broadbandExpiry: '2027-03-31T00:00:00.000Z',
  fixedIp: true,
  currentIp: '112.120.34.30',
  method1: 'TeamViewer',
  port1: 5938,
  method2: 'AnyDesk',
  port2: 7070,
  remoteContact: '陳生 / +852 9123 4567',
  remoteRemark: 'XT800: 9958109\ntv: 350669769',
  remoteUpdatedAt: '2026-09-23T09:17:13.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const hardware: ShopHardware = {
  shop: {
    shopCode: 'SH001',
    name: '稻香-尖沙咀店',
    client: { clientCode: 'C001', name: '稻香集團' },
  },
  hardware: [
    {
      id: 'DEV-SH001-01',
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
      equipmentStatus: 'CUSTOMER',
      status: 'IN_USE',
      warrantyScope: 'PARTS_AND_LABOUR',
      warrantyStart: '2026-01-01T00:00:00.000Z',
      warrantyEnd: '2027-12-31T00:00:00.000Z',
      currentWarrantyScope: 'PARTS_AND_LABOUR',
      currentWarrantyStart: '2026-01-01T00:00:00.000Z',
      currentWarrantyEnd: '2027-12-31T00:00:00.000Z',
      deliveredAt: '2026-01-10T00:00:00.000Z',
      startUseDate: '2026-01-15T00:00:00.000Z',
      location: '前台收銀位',
      locationAdditional: '收銀台 1 號機',
      remark: null,
    },
  ],
  total: 1,
}

async function mountDetail(tab?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/clients/:clientCode',
        name: 'client-detail',
        component: { template: '<div />' },
      },
      {
        path: '/shops/:shopCode',
        name: 'shop-detail',
        component: { template: '<div />' },
      },
      {
        path: '/shops/:shopCode/hardware',
        redirect: (to) => ({
          name: 'shop-detail',
          params: { shopCode: to.params.shopCode },
          query: { tab: 'hardware' },
        }),
      },
    ],
  })
  await router.push(tab ? `/shops/SH001?tab=${tab}` : '/shops/SH001')
  await router.isReady()

  const wrapper = mount(ShopDetailView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return wrapper
}

/** el-tabs 用 aria-hidden 标记非激活页签 */
function paneHidden(
  wrapper: Awaited<ReturnType<typeof mountDetail>>,
  panelTestId: string,
): string | null {
  return (
    wrapper
      .get(`[data-testid="${panelTestId}"]`)
      .element.closest('.el-tab-pane')
      ?.getAttribute('aria-hidden') ?? null
  )
}

describe('ShopDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(shopsApi.get).mockResolvedValue(detail)
    vi.mocked(shopsApi.hardware).mockResolvedValue(hardware)
  })

  it('默认显示门店基本资料与所属客户', async () => {
    const wrapper = await mountDetail()

    expect(wrapper.get('[data-testid="shop-name"]').text()).toBe(
      '稻香-尖沙咀店',
    )

    const panel = wrapper.get('[data-testid="panel-basic"]')
    expect(panel.text()).toContain('稻香集團')
    expect(panel.text()).toContain('香港尖沙咀彌敦道63號')
    expect(panel.text()).toContain('+852 2123 4567')
  })

  it('切到硬件页显示设备卡片', async () => {
    const wrapper = await mountDetail()

    await wrapper.get('[data-testid="tab-hardware"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-hardware"]')
    expect(panel.text()).toContain('輕觸電腦')
    expect(panel.text()).toContain('PP975500W003260043')
    expect(panel.text()).toContain('使用中')
    expect(panel.text()).toContain('人工及零件')
  })

  it('切到远程资料页显示 IP、远程方式与备注', async () => {
    const wrapper = await mountDetail()

    await wrapper.get('[data-testid="tab-remote"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-remote"]')
    expect(panel.text()).toContain('HKT')
    expect(panel.text()).toContain('112.120.34.30')
    expect(panel.text()).toContain('TeamViewer')
    expect(wrapper.get('[data-testid="remote-remark"]').text()).toContain(
      'XT800: 9958109',
    )
  })

  it('支持通过 ?tab= 直接打开指定页签', async () => {
    const wrapper = await mountDetail('remote')

    // el-tabs 保留所有页签的 DOM，非激活页签用 aria-hidden + display:none 隐藏
    expect(paneHidden(wrapper, 'panel-remote')).toBe('false')
    expect(paneHidden(wrapper, 'panel-basic')).toBe('true')
  })

  it('门店不存在（404107）时显示「門店不存在」', async () => {
    vi.mocked(shopsApi.get).mockRejectedValue(
      new ApiError(404107, 'not found'),
    )

    const wrapper = await mountDetail()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error"]').text()).toContain('門店不存在')
  })
})
