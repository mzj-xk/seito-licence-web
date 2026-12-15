<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
</script>

<template>
  <main class="home">
    <h1>{{ t('home.title') }}</h1>
    <p>{{ t('home.subtitle') }}</p>
    <p class="hint">{{ t('home.apiHint', { url: apiBaseUrl }) }}</p>
  </main>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 32px;
}

.hint {
  color: var(--color-text-muted, #6b7280);
  font-size: 12px;
}
</style>
