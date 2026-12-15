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
  padding: 4px 8px;
  border: 1px solid var(--color-border, #d1d5db);
  border-radius: var(--radius-sm, 8px);
  background: #fff;
  color: var(--color-text, #1f2937);
  font-size: 13px;
}
</style>
