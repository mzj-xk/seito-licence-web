import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { i18n } from '@/i18n'
import DebugBanner from '../DebugBanner.vue'

describe('DebugBanner', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh-TW'
  })

  it('渲染内部调试提醒文案', () => {
    const wrapper = mount(DebugBanner, { global: { plugins: [i18n] } })
    const banner = wrapper.get('[data-testid="debug-banner"]')

    expect(banner.attributes('role')).toBe('alert')
    expect(banner.text()).toContain(
      '本網頁為內部除錯版本 · 僅供內部除錯使用，不作為正式用途',
    )
  })
})
