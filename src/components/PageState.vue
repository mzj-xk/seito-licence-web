<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ErrorAlert from './ErrorAlert.vue'

withDefaults(
  defineProps<{
    loading: boolean
    errorCode: number | null
    empty: boolean
    emptyText?: string
  }>(),
  { emptyText: '' },
)

const emit = defineEmits<{
  retry: []
}>()

const { t } = useI18n()
</script>

<template>
  <p v-if="loading" class="state" data-testid="loading">
    {{ t('common.loading') }}
  </p>

  <div v-else-if="errorCode !== null" class="state" data-testid="error">
    <ErrorAlert :code="errorCode" variant="plain" />
    <button type="button" class="secondary" @click="emit('retry')">
      {{ t('common.retry') }}
    </button>
  </div>

  <p v-else-if="empty" class="state" data-testid="empty">
    {{ emptyText }}
  </p>

  <slot v-else />
</template>

<style scoped>
.secondary {
  margin-top: 8px;
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font-size: 13px;
  cursor: pointer;
}
</style>
