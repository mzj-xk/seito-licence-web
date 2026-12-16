<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { LOCALE_OPTIONS, setLocale, type AppLocale } from '@/i18n'

const { locale, t } = useI18n()

function onChange(value: AppLocale): void {
  setLocale(value)
}
</script>

<template>
  <div class="locale-switcher">
    <el-select
      :model-value="locale"
      :aria-label="t('common.language')"
      data-testid="locale-switcher"
      @change="onChange"
    >
      <el-option
        v-for="option in LOCALE_OPTIONS"
        :key="option.value"
        :value="option.value"
        :label="option.label"
      />
    </el-select>
  </div>
</template>

<style scoped>
.locale-switcher {
  /* 顶栏里的下拉保持内容宽度：el-select 默认铺满父容器 */
  width: 140px;
}
</style>
