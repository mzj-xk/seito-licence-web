<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** 可选标题；不传则只有正文 */
    title?: string
    message: string
    confirmLabel: string
    cancelLabel: string
    busy?: boolean
    /** 只有「确定」按钮时设为 false（如会话失效提示） */
    showCancel?: boolean
  }>(),
  { showCancel: true },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const cancelButton = ref<{ $el?: HTMLElement } | null>(null)

watch(
  () => props.open,
  (open) => {
    // 打开时焦点落在「取消」上：误按回车不会触发破坏性操作
    if (open) {
      void nextTick(() => cancelButton.value?.$el?.focus())
    }
  },
)
</script>

<template>
  <el-dialog
    :model-value="open"
    :show-close="false"
    align-center
    width="420px"
    :close-on-click-modal="false"
    @update:model-value="
      (value: boolean) => {
        if (!value) emit('cancel')
      }
    "
  >
    <div
      v-if="open"
      class="confirm"
      role="dialog"
      aria-modal="true"
      data-testid="confirm-dialog"
    >
      <h3 v-if="title" class="confirm__title" data-testid="confirm-title">
        {{ title }}
      </h3>
      <p class="confirm__text" data-testid="confirm-text">{{ message }}</p>

      <div class="confirm__actions">
        <el-button
          v-if="showCancel !== false"
          ref="cancelButton"
          data-testid="confirm-cancel"
          @click="emit('cancel')"
        >
          {{ cancelLabel }}
        </el-button>
        <el-button
          type="primary"
          data-testid="confirm-ok"
          :loading="busy"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </el-button>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.confirm__title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
}

.confirm__text {
  margin: 0 0 20px;
  color: var(--color-text);
  font-size: 15px;
  line-height: 1.5;
}

.confirm__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
