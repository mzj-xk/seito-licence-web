<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { errorMessageKey } from '@/utils/error-message'

withDefaults(
  defineProps<{
    code: number | null
    /** banner：红色横幅（表单内联）；plain：无底色（页面态里用） */
    variant?: 'banner' | 'plain'
    testId?: string
  }>(),
  { variant: 'banner', testId: 'error-alert' },
)

const { t } = useI18n()
</script>

<template>
  <p
    v-if="code !== null"
    :class="['error-alert', `error-alert--${variant}`]"
    role="alert"
    :data-testid="testId"
  >
    {{ t(errorMessageKey(code)) }}
  </p>
</template>

<style scoped>
.error-alert {
  margin: 0;
  font-size: 13px;
}

.error-alert--banner {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: #fdecec;
  color: #b3261e;
}

.error-alert--plain {
  color: var(--color-text-muted);
}
</style>
