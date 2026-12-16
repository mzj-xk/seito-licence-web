<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { errorMessageKey } from '@/utils/error-message'

withDefaults(
  defineProps<{
    code: number | null
    testId?: string
  }>(),
  { testId: 'error-alert' },
)

const { t } = useI18n()
</script>

<template>
  <el-alert
    v-if="code !== null"
    class="error-alert"
    type="error"
    :title="t(errorMessageKey(code))"
    :closable="false"
    show-icon
    :data-testid="testId"
  />
</template>

<style scoped>
.error-alert {
  margin-bottom: 12px;
}
</style>
