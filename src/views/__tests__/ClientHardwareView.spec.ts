import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { clientsApi } from '@/api/clients'
import { ApiError } from '@/api/http'
import type { ClientHardware } from '@/types/hardware'
import ClientHardwareView from '../ClientHardwareView.vue'

vi.mock('@/api/clients', () => ({
  clientsApi: {
    list: vi.fn<() => Promise<unknown[]>>(),
    listHardware: vi.fn<() => Promise<ClientHardware>>(),
  },
}))

const payload: ClientHardware = {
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
    {
      id: 'DEV-C001-04',
      sn: 'TMT88001234',
      model: {
        code: 'TM-T88',
        nameZh: '熱感票據印機',
        nameEn: 'Epson TM-T88 Thermal Printer',
        brand: 'Epson',
      },
      equipmentType: {
        code: 'HALL_PRINTER',
        nameZh: '廳面印機',
        nameEn: 'Hall Printer',
      },
      warrantyScope: 'LABOUR_ONLY',
      equipmentStatus: 'SEITO_EQUIPMENT',
      warrantyEnd: null,
      location: null,
    },
  ],
}

async function mountHardware() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/clients',
        name: 'client-list',
        component: { template: '<div />' },
      },
      {
        path: '/clients/:clientCode/hardware',
        name: 'client-hardware',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push('/clients/C001/hardware')
  await router.isReady()

  const wrapper = mount(ClientHardwareView, {
    global: {
      plugins: [i18n, router],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()

  return wrapper
}

describe('ClientHardwareView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(clientsApi.listHardware).mockResolvedValue(payload)
  })

  it('按 PRD §4.1 渲染卡片：分类、保养范围、完整型号、SN', async () => {
    const wrapper = await mountHardware()

    expect(wrapper.get('[data-testid="client-name"]').text()).toBe(
      '稻香-尖沙咀店',
    )

    const card = wrapper.get('[data-testid="hardware-PP975500W003260043"]')
    expect(card.text()).toContain('輕觸電腦')
    expect(card.text()).toContain('人工及零件')
    expect(card.text()).toContain('FEC PP-9755W 15.6-inch Terminal')
    expect(card.text()).toContain('PP975500W003260043')

    const second = wrapper.get('[data-testid="hardware-TMT88001234"]')
    expect(second.text()).toContain('廳面印機')
    expect(second.text()).toContain('只包人工')
    expect(second.text()).toContain('借機')
  })

  it('请求使用路由里的客户编号', async () => {
    await mountHardware()

    expect(clientsApi.listHardware).toHaveBeenCalledWith('C001')
  })

  it('客户没有设备时显示空态', async () => {
    vi.mocked(clientsApi.listHardware).mockResolvedValue({
      client: payload.client,
      hardware: [],
    })

    const wrapper = await mountHardware()

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })

  it('客户不存在（404103）时显示「客戶不存在」', async () => {
    vi.mocked(clientsApi.listHardware).mockRejectedValue(
      new ApiError(404103, 'not found'),
    )

    const wrapper = await mountHardware()

    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error"]').text()).toContain('客戶不存在')
  })
})
