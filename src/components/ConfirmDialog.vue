<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

const props = defineProps<{
  open: boolean
  message: string
  confirmLabel: string
  cancelLabel: string
  busy?: boolean
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const cancelButton = ref<HTMLButtonElement | null>(null)

watch(
  () => props.open,
  (open) => {
    if (open) {
      void nextTick(() => cancelButton.value?.focus())
    }
  },
)
</script>

<template>
  <div
    v-if="open"
    class="confirm"
    role="dialog"
    aria-modal="true"
    data-testid="confirm-dialog"
    @keydown.esc="emit('cancel')"
  >
    <div class="confirm__panel">
      <p class="confirm__text" data-testid="confirm-text">{{ message }}</p>

      <div class="confirm__actions">
        <button
          ref="cancelButton"
          type="button"
          class="secondary"
          data-testid="confirm-cancel"
          @click="emit('cancel')"
        >
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          class="primary"
          data-testid="confirm-ok"
          :disabled="busy"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.confirm {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgb(15 53 87 / 35%);
}

.confirm__panel {
  width: 100%;
  max-width: 380px;
  padding: 20px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: 0 12px 40px rgb(15 53 87 / 24%);
}

.confirm__text {
  margin-bottom: 20px;
  font-size: 15px;
}

.confirm__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.secondary {
  padding: 8px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font-size: 14px;
  cursor: pointer;
}

.primary {
  padding: 8px 16px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-primary-strong);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
