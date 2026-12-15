import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { i18n } from '@/i18n'
import HomeView from '../HomeView.vue'

function mountHome() {
  return mount(HomeView, { global: { plugins: [i18n] } })
}

describe('HomeView', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh-TW'
  })

  it('默认繁体中文下渲染平台名称与副标题', () => {
    const wrapper = mountHome()

    expect(wrapper.get('h1').text()).toBe('Seito Licence')
    expect(wrapper.text()).toContain('維修服務管理平台')
  })

  it('切换到简体中文后文案跟随变化', async () => {
    const wrapper = mountHome()
    i18n.global.locale.value = 'zh-CN'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('维修服务管理平台')
  })

  it('切换到英文后文案跟随变化', async () => {
    const wrapper = mountHome()
    i18n.global.locale.value = 'en'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Repair Service Management Platform')
  })
})
