import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { geocodeApi } from '@/api/geocode'
import { ApiError } from '@/api/http'
import LocationTestView from '../LocationTestView.vue'

vi.mock('@/api/geocode', () => ({
  geocodeApi: {
    geocode: vi.fn<() => Promise<unknown>>(),
  },
}))

async function mountView() {
  const wrapper = mount(LocationTestView, {
    global: { plugins: [i18n] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.mocked(geocodeApi.geocode).mockReset()
  i18n.global.locale.value = 'zh-TW'
})

describe('LocationTestView', () => {
  it('输入地址后调用 geocode 并显示坐标', async () => {
    vi.mocked(geocodeApi.geocode).mockResolvedValue({
      address: '北京市朝阳区阜通东大街6号',
      lat: 39.990496,
      lng: 116.482086,
      level: '门址',
      coordSystem: 'GCJ02',
    })

    const wrapper = await mountView()
    await wrapper.get('[data-testid="address1"]').setValue('北京市朝阳区阜通东大街6号')
    await wrapper.get('[data-testid="geocode"]').trigger('click')
    await flushPromises()

    expect(geocodeApi.geocode).toHaveBeenCalledWith({
      address1: '北京市朝阳区阜通东大街6号',
      address2: undefined,
      address3: undefined,
    })
    expect(wrapper.get('[data-testid="result-lat"]').text()).toBe('39.990496')
    expect(wrapper.get('[data-testid="result-lng"]').text()).toBe('116.482086')
  })

  it('地址为空时不调用接口', async () => {
    const wrapper = await mountView()
    await wrapper.get('[data-testid="geocode"]').trigger('click')
    await flushPromises()

    expect(geocodeApi.geocode).not.toHaveBeenCalled()
  })

  it('接口失败时显示错误提示', async () => {
    vi.mocked(geocodeApi.geocode).mockRejectedValue(new ApiError(400100, 'bad'))

    const wrapper = await mountView()
    await wrapper.get('[data-testid="address1"]').setValue('不存在的地址')
    await wrapper.get('[data-testid="geocode"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="geocode-error"]').exists()).toBe(true)
  })

  it('获取浏览器定位并显示经纬度', async () => {
    const getCurrentPosition = vi.fn<(success: PositionCallback) => void>(
      (success) =>
        success({
          coords: {
            latitude: 22.2989,
            longitude: 114.1723,
            accuracy: 12,
          },
        } as GeolocationPosition),
    )
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    })

    const wrapper = await mountView()
    await wrapper.get('[data-testid="locate"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="current-lat"]').text()).toBe('22.2989')
    expect(wrapper.get('[data-testid="current-lng"]').text()).toBe('114.1723')
  })

  it('同时有店舖坐标和当前定位时显示距离', async () => {
    vi.mocked(geocodeApi.geocode).mockResolvedValue({
      address: '北京市朝阳区阜通东大街6号',
      lat: 39.990496,
      lng: 116.482086,
      level: '门址',
      coordSystem: 'GCJ02',
    })
    const getCurrentPosition = vi.fn<(success: PositionCallback) => void>(
      (success) =>
        success({
          coords: {
            latitude: 39.990496,
            longitude: 116.482086,
            accuracy: 10,
          },
        } as GeolocationPosition),
    )
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    })

    const wrapper = await mountView()
    await wrapper.get('[data-testid="address1"]').setValue('北京市朝阳区阜通东大街6号')
    await wrapper.get('[data-testid="geocode"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="locate"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="distance"]').text()).toBe('0 公尺')
  })

  it('定位权限被拒绝时显示提示', async () => {
    const getCurrentPosition = vi.fn<
      (_success: PositionCallback, error: PositionErrorCallback) => void
    >(
      (_success, error) =>
        error({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    )
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    })

    const wrapper = await mountView()
    await wrapper.get('[data-testid="locate"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="locate-error"]').exists()).toBe(true)
  })

  it('手输经纬度后显示坐标点', async () => {
    const wrapper = await mountView()
    await wrapper.get('[data-testid="manual-lat"]').setValue('22.5431')
    await wrapper.get('[data-testid="manual-lng"]').setValue('114.0579')
    await wrapper.get('[data-testid="manual-locate"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="manual-point-lat"]').text()).toBe('22.5431')
    expect(wrapper.get('[data-testid="manual-point-lng"]').text()).toBe('114.0579')
  })

  it('手输坐标非法时不显示坐标点', async () => {
    const wrapper = await mountView()
    await wrapper.get('[data-testid="manual-lat"]').setValue('abc')
    await wrapper.get('[data-testid="manual-lng"]').setValue('200')
    await wrapper.get('[data-testid="manual-locate"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="manual-point"]').exists()).toBe(false)
  })
})
