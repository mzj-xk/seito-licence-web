<script setup lang="ts">
import { WarningFilled } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="debug-banner" role="alert" data-testid="debug-banner">
    <WarningFilled class="debug-banner__icon" aria-hidden="true" />
    <span class="debug-banner__text">{{ t('banner.internalOnly') }}</span>
    <WarningFilled class="debug-banner__icon" aria-hidden="true" />
  </div>
</template>

<style scoped>
/* 斜向警示条纹：低对比度的橙色明暗交替，远看是纯色、近看有警示感 */
.debug-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  padding: 10px var(--layout-pad);
  background: repeating-linear-gradient(
    -45deg,
    #f97316,
    #f97316 18px,
    #ea580c 18px,
    #ea580c 36px
  );
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.4;
  text-align: center;
}

.debug-banner__icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .debug-banner {
    padding: 8px var(--layout-pad);
    font-size: 13px;
  }
}
</style>
