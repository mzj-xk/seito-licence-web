import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { i18n, LOCALE_STORAGE_KEY } from '@/i18n'
import LocaleSwitcher from '../LocaleSwitcher.vue'

function mountSwitcher() {
  return mount(LocaleSwitcher, { global: { plugins: [i18n] } })
}

/** el-select 的下拉挂在 body 上，用 aria-controls 取到当前 select 的 listbox */
async function openOptions(wrapper: ReturnType<typeof mountSwitcher>) {
  const select = wrapper.get('[data-testid="locale-switcher"]')
  const listId = select.get('[role="combobox"]').attributes('aria-controls')

  await select.find('.el-select__wrapper').trigger('click')
  await flushPromises()

  const list = listId ? document.getElementById(listId) : null

  if (!list) {
    throw new Error('locale dropdown not rendered')
  }

  return list
}

describe('LocaleSwitcher', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh-TW'
    localStorage.clear()
  })

  it('切换语言后更新 locale、持久化并同步 html lang', async () => {
    const wrapper = mountSwitcher()
    const list = await openOptions(wrapper)

    const english = [...list.querySelectorAll('.el-select-dropdown__item')].find(
      (item) => item.textContent?.trim() === 'English',
    )

    if (!english) {
      throw new Error('English option not found')
    }

    english.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(i18n.global.locale.value).toBe('en')
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('渲染三个语言选项', async () => {
    const wrapper = mountSwitcher()
    const list = await openOptions(wrapper)

    expect(
      [...list.querySelectorAll('.el-select-dropdown__item')].map((item) =>
        item.textContent?.trim(),
      ),
    ).toEqual(['简体中文', '繁體中文', 'English'])
  })
})
