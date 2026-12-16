<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { errorMessageKey } from '@/utils/error-message'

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
  <div v-if="loading" class="state" data-testid="loading">
    <el-skeleton :rows="4" animated />
  </div>

  <div v-else-if="errorCode !== null" class="state" data-testid="error">
    <el-alert
      :title="t(errorMessageKey(errorCode))"
      type="error"
      :closable="false"
      show-icon
    />
    <el-button class="state__action" @click="emit('retry')">
      {{ t('common.retry') }}
    </el-button>
  </div>

  <el-empty
    v-else-if="empty"
    :description="emptyText"
    :image-size="96"
    data-testid="empty"
  />

  <slot v-else />
</template>

<style scoped>
.state {
  padding: 32px 0;
}

.state__action {
  display: block;
  margin: 12px auto 0;
}
</style>
