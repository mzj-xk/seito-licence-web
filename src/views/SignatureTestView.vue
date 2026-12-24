<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { shopsApi } from '@/api/shops'
import { uploadsApi } from '@/api/uploads'
import type { ShopDetail } from '@/types/shop'

/** 模拟 PRD P21 的客户签名：画布手写 → 导出 PNG → 走 POST /api/uploads */
const SEED_SHOP_CODE = 'S93002'

const { t } = useI18n()

const canvasEl = ref<HTMLCanvasElement | null>(null)
const shop = ref<ShopDetail | null>(null)
const shopError = ref(false)
const hasInk = ref(false)
const uploading = ref(false)
const uploadedUrl = ref<string | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let drawing = false

onMounted(async () => {
  const canvas = canvasEl.value

  if (canvas) {
    const ratio = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = Math.max(Math.round(rect.width), 1) * ratio
    canvas.height = Math.max(Math.round(rect.height), 1) * ratio
    ctx = canvas.getContext('2d')

    if (ctx) {
      ctx.scale(ratio, ratio)
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#111'
    }
  }

  try {
    shop.value = await shopsApi.get(SEED_SHOP_CODE)
  } catch {
    shopError.value = true
  }
})

function positionOf(event: PointerEvent): { x: number; y: number } {
  const rect = canvasEl.value?.getBoundingClientRect()
  return {
    x: event.clientX - (rect?.left ?? 0),
    y: event.clientY - (rect?.top ?? 0),
  }
}

function startStroke(event: PointerEvent): void {
  if (!ctx) {
    return
  }

  drawing = true
  canvasEl.value?.setPointerCapture?.(event.pointerId)
  const { x, y } = positionOf(event)
  ctx.beginPath()
  ctx.moveTo(x, y)
}

function continueStroke(event: PointerEvent): void {
  if (!drawing || !ctx) {
    return
  }

  const { x, y } = positionOf(event)
  ctx.lineTo(x, y)
  ctx.stroke()
  hasInk.value = true
}

function endStroke(): void {
  drawing = false
}

function clear(): void {
  const canvas = canvasEl.value

  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  hasInk.value = false
  uploadedUrl.value = null
}

async function save(): Promise<void> {
  if (!hasInk.value) {
    ElMessage.warning(t('signatureTest.empty'))
    return
  }

  const canvas = canvasEl.value

  if (!canvas) {
    return
  }

  uploading.value = true

  try {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    )

    if (!blob) {
      ElMessage.error(t('signatureTest.exportFailed'))
      return
    }

    const result = await uploadsApi.upload(
      new File([blob], 'signature.png', { type: 'image/png' }),
    )
    uploadedUrl.value = result.url
  } catch {
    ElMessage.error(t('signatureTest.uploadFailed'))
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <main class="signature-test">
    <el-card class="signature-test__card">
      <h1 class="signature-test__title">{{ t('signatureTest.title') }}</h1>
      <p class="signature-test__subtitle">{{ t('signatureTest.subtitle') }}</p>

      <el-descriptions :column="1" border data-testid="signature-shop">
        <el-descriptions-item :label="t('signatureTest.shopLabel')">
          <span v-if="shop">{{ shop.name }}（{{ shop.shopCode }}）</span>
          <span v-else-if="shopError">{{ t('signatureTest.shopMissing') }}</span>
          <span v-else>…</span>
        </el-descriptions-item>
        <el-descriptions-item
          v-if="shop"
          :label="t('signatureTest.addressLabel')"
        >
          {{ shop.address1 ?? '—' }}
        </el-descriptions-item>
      </el-descriptions>

      <h2 class="signature-test__section">{{ t('signatureTest.canvasTitle') }}</h2>
      <p class="signature-test__hint">{{ t('signatureTest.canvasHint') }}</p>

      <canvas
        ref="canvasEl"
        class="signature-test__canvas"
        data-testid="signature-canvas"
        @pointerdown="startStroke"
        @pointermove="continueStroke"
        @pointerup="endStroke"
        @pointerleave="endStroke"
      />

      <div class="signature-test__actions">
        <el-button data-testid="signature-clear" @click="clear">
          {{ t('signatureTest.clear') }}
        </el-button>
        <el-button
          type="primary"
          :loading="uploading"
          data-testid="signature-save"
          @click="save"
        >
          {{ uploading ? t('signatureTest.saving') : t('signatureTest.save') }}
        </el-button>
      </div>

      <template v-if="uploadedUrl">
        <h2 class="signature-test__section">{{ t('signatureTest.resultTitle') }}</h2>
        <p class="signature-test__hint">{{ t('signatureTest.resultHint') }}</p>
        <img
          class="signature-test__preview"
          :src="uploadedUrl"
          :alt="t('signatureTest.resultTitle')"
          data-testid="signature-preview"
        />
        <p class="signature-test__url" data-testid="signature-url">
          {{ uploadedUrl }}
        </p>
      </template>
    </el-card>
  </main>
</template>

<style scoped>
.signature-test {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.signature-test__card {
  max-width: 720px;
  border-radius: 12px;
}

.signature-test__title {
  margin: 0 0 4px;
  font-size: 22px;
}

.signature-test__subtitle,
.signature-test__hint {
  margin: 0 0 16px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.signature-test__section {
  margin: 20px 0 8px;
  font-size: 15px;
}

.signature-test__canvas {
  display: block;
  width: 100%;
  height: 220px;
  border: 1px dashed var(--el-border-color);
  border-radius: 8px;
  background: #fff;
  touch-action: none;
  cursor: crosshair;
}

.signature-test__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}

.signature-test__preview {
  display: block;
  max-width: 100%;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.signature-test__url {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  word-break: break-all;
}
</style>
