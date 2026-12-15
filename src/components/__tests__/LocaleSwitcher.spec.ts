import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { i18n, LOCALE_STORAGE_KEY } from '@/i18n'
import LocaleSwitcher from '../LocaleSwitcher.vue'

describe('LocaleSwitcher', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh-TW'
    localStorage.clear()
  })

  it('切换语言后更新 locale、持久化并同步 html lang', async () => {
    const wrapper = mount(LocaleSwitcher, { global: { plugins: [i18n] } })

    await wrapper.get('select').setValue('en')

    expect(i18n.global.locale.value).toBe('en')
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('渲染三个语言选项', () => {
    const wrapper = mount(LocaleSwitcher, { global: { plugins: [i18n] } })

    expect(wrapper.findAll('option').map((option) => option.text())).toEqual([
      '简体中文',
      '繁體中文',
      'English',
    ])
  })
})
