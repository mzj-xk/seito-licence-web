<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import QRCode from 'qrcode'
import { deliveryApi } from '@/api/delivery'
import { errorCodeOf } from '@/api/http'

const { t, d } = useI18n()

const srNo = ref('SR999001')
const blank = ref(true)
const generating = ref(false)
const creating = ref(false)
const documentInfo = ref<{ sizeBytes: number; generatedAt: string } | null>(null)
const previewUrl = ref<string | null>(null)
const qrDataUrl = ref<string | null>(null)
const downloadUrl = ref<string | null>(null)
const expiresAt = ref<string | null>(null)
const errorCode = ref<number | null>(null)

function normalize(): string {
  return srNo.value.trim().toUpperCase()
}

function resetPreview(): void {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
}

onUnmounted(resetPreview)

async function generateDocument(): Promise<void> {
  const number = normalize()

  if (!number) {
    ElMessage.warning(t('deliveryTest.srRequired'))
    return
  }

  generating.value = true
  errorCode.value = null
  resetPreview()

  try {
    const result = await deliveryApi.generateDocument(number, {
      blank: blank.value,
    })
    documentInfo.value = {
      sizeBytes: result.sizeBytes,
      generatedAt: result.generatedAt,
    }
    previewUrl.value = URL.createObjectURL(await deliveryApi.fetchDocument(number))
    ElMessage.success(t('deliveryTest.documentReady'))
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    generating.value = false
  }
}

async function createQr(): Promise<void> {
  const number = normalize()

  if (!number) {
    ElMessage.warning(t('deliveryTest.srRequired'))
    return
  }

  creating.value = true
  errorCode.value = null
  qrDataUrl.value = null

  try {
    const result = await deliveryApi.createToken(number)
    downloadUrl.value = result.downloadUrl
    expiresAt.value = result.expiresAt
    qrDataUrl.value = await QRCode.toDataURL(result.downloadUrl, {
      width: 280,
      margin: 2,
    })
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <main class="delivery-test">
    <el-card class="delivery-test__card">
      <h1 class="delivery-test__title">{{ t('deliveryTest.title') }}</h1>
      <p class="delivery-test__subtitle">{{ t('deliveryTest.subtitle') }}</p>

      <el-form label-position="top" @submit.prevent="generateDocument">
        <el-form-item :label="t('deliveryTest.srNo')">
          <el-input
            v-model="srNo"
            data-testid="delivery-sr"
            :placeholder="t('deliveryTest.srPlaceholder')"
            clearable
          />
        </el-form-item>
        <el-form-item>
          <el-checkbox v-model="blank" data-testid="blank-template">
            {{ t('deliveryTest.blankTemplate') }}
          </el-checkbox>
        </el-form-item>
      </el-form>

      <div class="delivery-test__actions">
        <el-button :loading="generating" data-testid="generate-document" @click="generateDocument">
          {{ generating ? t('deliveryTest.generating') : t('deliveryTest.generateDocument') }}
        </el-button>
        <el-button type="primary" :loading="creating" data-testid="create-qr" @click="createQr">
          {{ creating ? t('deliveryTest.creating') : t('deliveryTest.createQr') }}
        </el-button>
      </div>

      <el-alert
        v-if="errorCode !== null"
        class="delivery-test__alert"
        type="error"
        :closable="false"
        :title="t('deliveryTest.failed', { code: errorCode })"
        data-testid="delivery-error"
      />

      <template v-if="previewUrl">
        <h2 class="delivery-test__section">{{ t('deliveryTest.previewTitle') }}</h2>
        <img
          class="delivery-test__preview"
          :src="previewUrl"
          :alt="t('deliveryTest.previewTitle')"
          data-testid="document-preview"
        />
      </template>

      <template v-if="documentInfo">
        <h2 class="delivery-test__section">{{ t('deliveryTest.documentTitle') }}</h2>
        <el-descriptions :column="1" border data-testid="document-info">
          <el-descriptions-item :label="t('deliveryTest.documentSize')">
            {{ t('deliveryTest.sizeKb', { kb: Math.round(documentInfo.sizeBytes / 1024) }) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('deliveryTest.generatedAt')">
            {{ d(new Date(documentInfo.generatedAt), 'short') }}
          </el-descriptions-item>
        </el-descriptions>
      </template>

      <template v-if="qrDataUrl && downloadUrl">
        <h2 class="delivery-test__section">{{ t('deliveryTest.qrTitle') }}</h2>
        <p class="delivery-test__hint">{{ t('deliveryTest.qrHint') }}</p>
        <img
          class="delivery-test__qr"
          :src="qrDataUrl"
          :alt="t('deliveryTest.qrTitle')"
          data-testid="delivery-qr"
        />
        <p class="delivery-test__url" data-testid="delivery-url">
          <a :href="downloadUrl" target="_blank" rel="noopener noreferrer">
            {{ downloadUrl }}
          </a>
        </p>
        <p v-if="expiresAt" class="delivery-test__hint" data-testid="delivery-expires">
          {{ t('deliveryTest.expiresAt', { time: d(new Date(expiresAt), 'short') }) }}
        </p>
      </template>
    </el-card>
  </main>
</template>

<style scoped>
.delivery-test {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.delivery-test__card {
  max-width: 640px;
  border-radius: 12px;
}

.delivery-test__title {
  margin: 0 0 4px;
  font-size: 22px;
}

.delivery-test__subtitle,
.delivery-test__hint {
  margin: 0 0 16px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.delivery-test__actions {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.delivery-test__section {
  margin: 20px 0 8px;
  font-size: 15px;
}

.delivery-test__alert {
  margin-bottom: 12px;
}

.delivery-test__preview {
  display: block;
  width: 100%;
  max-width: 560px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.delivery-test__qr {
  display: block;
  width: 280px;
  height: 280px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.delivery-test__url {
  margin: 12px 0 0;
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  word-break: break-all;
}
</style>
