<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { HardwareItem } from '@/types/hardware'

const props = defineProps<{
  hardware: HardwareItem
}>()

const { t } = useI18n()

const categoryName = computed(
  () => props.hardware.equipmentType?.nameZh ?? t('hardware.card.noCategory'),
)

const modelName = computed(
  () => props.hardware.model.nameEn ?? props.hardware.model.nameZh,
)
</script>

<template>
  <article class="card" :data-testid="`hardware-${hardware.sn}`">
    <header class="card__head">
      <span class="card__category">{{ categoryName }}</span>
      <span
        :class="[
          'card__warranty',
          {
            'card__warranty--labour':
              hardware.warrantyScope === 'LABOUR_ONLY',
          },
        ]"
        :data-testid="`warranty-${hardware.sn}`"
      >
        {{ t(`hardware.warranty.${hardware.warrantyScope}`) }}
      </span>
    </header>

    <p class="card__model">{{ modelName }}</p>

    <p class="card__sn">
      <span class="card__sn-label">{{ t('hardware.card.sn') }}</span>
      <span class="mono">{{ hardware.sn }}</span>
    </p>

    <span
      v-if="hardware.equipmentStatus === 'SEITO_EQUIPMENT'"
      class="card__loan"
    >
      {{ t('hardware.status.SEITO_EQUIPMENT') }}
    </span>
  </article>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.card__category {
  font-size: 16px;
  font-weight: 700;
}

.card__warranty {
  padding: 2px 10px;
  border-radius: 999px;
  background: #e7f4e8;
  color: #2e7d32;
  font-size: 12px;
  white-space: nowrap;
}

.card__warranty--labour {
  background: #eaf2fb;
  color: var(--color-primary-strong);
}

.card__model {
  margin: 0;
  color: var(--color-text);
  font-size: 14px;
}

.card__sn {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 12px;
}

.card__sn-label {
  margin-right: 6px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.card__loan {
  align-self: flex-start;
  padding: 2px 8px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  color: var(--color-text-muted);
  font-size: 12px;
}
</style>
