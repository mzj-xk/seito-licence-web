import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { clientsApi } from '@/api/clients'
import { ApiError } from '@/api/http'
import type { ClientDetail } from '@/types/client'
import type { ShopSummary } from '@/types/shop'
import ClientDetailView from '../ClientDetailView.vue'

vi.mock('@/api/clients', () => ({
  clientsApi: {
    list: vi.fn<() => Promise<unknown[]>>(),
    get: vi.fn<() => Promise<ClientDetail>>(),
    shops: vi.fn<() => Promise<ShopSummary[]>>(),
  },
}))

const detail: ClientDetail = {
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
  billName: '稻香集團有限公司',
  maName: '稻香集團',
  fax: '+852 2123 4501',
  address1: '香港尖沙咀彌敦道63號',
  address2: null,
  address3: null,
  warrantyStart: '2026-01-01T00:00:00.000Z',
  warrantyEnd: '2027-12-31T00:00:00.000Z',
  remark: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const shops: ShopSummary[] = [
  {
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
  },
  {
    shopCode: 'SH002',
    clientCode: 'C001',
    clientName: '稻香集團',
    name: '稻香-旺角店',
    nameEn: null,
    address1: '香港旺角西洋菜南街1號',
    address2: null,
    address3: null,
    contact: null,
    tel: null,
    region: 'HK',
    maActive: false,
  },
]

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
        path: '/shops/:shopCode',
        name: 'shop-detail',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(tab ? `/clients/C001?tab=${tab}` : '/clients/C001')
  await router.isReady()

  const wrapper = mount(ClientDetailView, {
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

describe('ClientDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(clientsApi.get).mockResolvedValue(detail)
    vi.mocked(clientsApi.shops).mockResolvedValue(shops)
  })

  it('默认显示客户基本资料', async () => {
    const wrapper = await mountDetail()

    expect(wrapper.get('[data-testid="client-name"]').text()).toBe('稻香集團')

    const panel = wrapper.get('[data-testid="panel-basic"]')
    expect(panel.text()).toContain('稻香集團')
    expect(panel.text()).toContain('+852 2123 4500')
    expect(panel.text()).toContain('group@ricegrain.example')
  })

  it('切到合约页显示账单名、保养状态与起止日期', async () => {
    const wrapper = await mountDetail()

    await wrapper.get('[data-testid="tab-contract"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-contract"]')
    expect(panel.text()).toContain('稻香集團有限公司')
    expect(panel.text()).toContain('有效')
    expect(panel.text()).toContain('開始日期')
  })

  it('切到门店页显示名下门店与状态', async () => {
    const wrapper = await mountDetail()

    await wrapper.get('[data-testid="tab-shops"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="panel-shops"]')
    expect(panel.text()).toContain('稻香-尖沙咀店')
    expect(panel.text()).toContain('SH001')
    expect(panel.text()).toContain('保養中')
    expect(panel.text()).toContain('未保養')
  })

  it('支持通过 ?tab= 直接打开指定页签', async () => {
    const wrapper = await mountDetail('shops')

    // el-tabs 保留所有页签的 DOM，非激活页签用 aria-hidden + display:none 隐藏
    expect(paneHidden(wrapper, 'panel-shops')).toBe('false')
    expect(paneHidden(wrapper, 'panel-basic')).toBe('true')
  })

  it('客户不存在（404103）时显示「客戶不存在」', async () => {
    vi.mocked(clientsApi.get).mockRejectedValue(
      new ApiError(404103, 'not found'),
    )

    const wrapper = await mountDetail()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error"]').text()).toContain('客戶不存在')
  })
})
