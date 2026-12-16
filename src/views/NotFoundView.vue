<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <main class="not-found">
    <el-result icon="warning" :title="t('notFound.title')" :sub-title="t('notFound.description')">
      <template #extra>
        <el-button tag="router-link" to="/" type="primary">
          {{ t('common.backHome') }}
        </el-button>
      </template>
    </el-result>
  </main>
</template>

<style scoped>
.not-found {
  padding: 32px;
}
</style>
