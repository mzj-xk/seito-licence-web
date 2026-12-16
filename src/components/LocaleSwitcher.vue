<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { LOCALE_OPTIONS, setLocale, type AppLocale } from '@/i18n'

const { locale, t } = useI18n()

function onChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  setLocale(value as AppLocale)
}
</script>

<template>
  <select
    class="locale-switcher"
    :value="locale"
    :aria-label="t('common.language')"
    data-testid="locale-switcher"
    @change="onChange"
  >
    <option
      v-for="option in LOCALE_OPTIONS"
      :key="option.value"
      :value="option.value"
    >
      {{ option.label }}
    </option>
  </select>
</template>

<style scoped>
.locale-switcher {
  /* 顶栏内的下拉保持内容宽度：全局 select 样式默认 width:100% */
  width: auto;
  min-width: 116px;
  padding: 6px 28px 6px 10px;
  appearance: none;
  /* 用 background-color 而不是 background 简写，避免把自绘箭头（background-image）重置掉 */
  background-color: #fff;
  background-image: linear-gradient(45deg, transparent 50%, #6b7280 50%),
    linear-gradient(135deg, #6b7280 50%, transparent 50%);
  background-position:
    calc(100% - 15px) 50%,
    calc(100% - 10px) 50%;
  background-size:
    5px 5px,
    5px 5px;
  background-repeat: no-repeat;
  border: 1px solid var(--color-border, #d1d5db);
  border-radius: var(--radius-sm, 8px);
  color: var(--color-text, #1f2937);
  font-size: 13px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.locale-switcher:hover {
  border-color: #c8d3dd;
}

.locale-switcher:focus {
  border-color: var(--color-primary-strong);
  outline: none;
  box-shadow: 0 0 0 3px rgb(13 99 165 / 12%);
}
</style>
