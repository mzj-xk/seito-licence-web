<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    value: string
    mono?: boolean
  }>(),
  { mono: false },
)
</script>

<template>
  <div class="field">
    <dt class="field__label">{{ label }}</dt>
    <dd :class="['field__value', { 'field__value--mono': mono }]">
      {{ value }}
    </dd>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.field__label {
  color: var(--color-text-muted);
  font-size: 12px;
}

.field__value {
  margin: 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.field__value--mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>
