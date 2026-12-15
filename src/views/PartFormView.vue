<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { partsApi } from '@/api/parts'
import { uploadsApi } from '@/api/uploads'
import { usePartStore } from '@/stores/parts'
import { assetUrl } from '@/utils/asset'
import { errorMessageKey } from '@/utils/error-message'
import { PartStatus } from '@/types/part'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = usePartStore()

const codeParam = computed(() =>
  typeof route.params.code === 'string' ? route.params.code : '',
)
const isEdit = computed(() => codeParam.value !== '')

const form = reactive({
  code: '',
  nameZh: '',
  nameEn: '',
  stock: 0,
  minStock: 0,
  maxStock: null as number | null,
  price: 0,
  cost: null as number | null,
  maxDiscount: null as number | null,
  currency: 'HKD',
  iconUrl: null as string | null,
  status: PartStatus.Active as PartStatus,
  modelCodes: [] as string[],
})

const loading = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const errorCode = ref<number | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const canSubmit = computed(
  () =>
    form.nameZh.trim() !== '' &&
    form.price >= 0 &&
    (isEdit.value || form.code.trim() !== ''),
)

function toNumberOrNull(event: Event): number | null {
  const raw = (event.target as HTMLInputElement).value
  return raw === '' ? null : Number(raw)
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) {
    return
  }

  uploading.value = true
  errorCode.value = null

  try {
    form.iconUrl = (await uploadsApi.upload(file)).url
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    uploading.value = false
    input.value = ''
  }
}

async function loadPart(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    const part = await partsApi.get(codeParam.value)

    form.code = part.code
    form.nameZh = part.nameZh
    form.nameEn = part.nameEn ?? ''
    form.stock = part.stock
    form.minStock = part.minStock
    form.maxStock = part.maxStock
    form.price = part.price
    form.cost = part.cost
    form.maxDiscount = part.maxDiscount
    form.currency = part.currency
    form.iconUrl = part.iconUrl
    form.status = part.status
    form.modelCodes = [...part.modelCodes]
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

async function submit(): Promise<void> {
  if (!canSubmit.value || submitting.value) {
    return
  }

  submitting.value = true
  errorCode.value = null

  const shared = {
    nameZh: form.nameZh.trim(),
    stock: form.stock,
    minStock: form.minStock,
    price: form.price,
    currency: form.currency.trim().toUpperCase() || 'HKD',
    status: form.status,
    modelCodes: form.modelCodes,
  }

  try {
    if (isEdit.value) {
      await store.update(codeParam.value, {
        ...shared,
        nameEn: form.nameEn.trim() || null,
        maxStock: form.maxStock,
        cost: form.cost,
        maxDiscount: form.maxDiscount,
        iconUrl: form.iconUrl,
      })
    } else {
      await store.create({
        ...shared,
        code: form.code.trim(),
        nameEn: form.nameEn.trim() || undefined,
        maxStock: form.maxStock ?? undefined,
        cost: form.cost ?? undefined,
        maxDiscount: form.maxDiscount ?? undefined,
        iconUrl: form.iconUrl ?? undefined,
      })
    }

    await router.push({ name: 'part-list' })
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  await store.loadModels()

  if (isEdit.value) {
    await loadPart()
  }
})
</script>

<template>
  <main class="part-form">
    <header class="toolbar">
      <h1>
        {{ isEdit ? t('parts.form.editTitle') : t('parts.form.createTitle') }}
      </h1>
      <RouterLink class="secondary" :to="{ name: 'part-list' }">
        {{ t('common.cancel') }}
      </RouterLink>
    </header>

    <p v-if="errorCode !== null" class="error" data-testid="form-error">
      {{ t(errorMessageKey(errorCode)) }}
    </p>

    <p v-if="loading" class="state">{{ t('common.loading') }}</p>

    <form v-else class="form" novalidate @submit.prevent="submit">
      <label class="field">
        <span>{{ t('parts.form.code') }}</span>
        <input
          v-model="form.code"
          type="text"
          maxlength="16"
          :disabled="isEdit"
          data-testid="part-code"
          required
        />
        <small v-if="!isEdit" class="hint">{{ t('parts.form.codeHint') }}</small>
      </label>

      <label class="field">
        <span>{{ t('parts.form.status') }}</span>
        <select v-model="form.status" data-testid="part-status">
          <option :value="PartStatus.Active">
            {{ t('parts.status.ACTIVE') }}
          </option>
          <option :value="PartStatus.Discontinued">
            {{ t('parts.status.DISCONTINUED') }}
          </option>
        </select>
      </label>

      <label class="field">
        <span>{{ t('parts.form.nameZh') }}</span>
        <input
          v-model="form.nameZh"
          type="text"
          maxlength="200"
          data-testid="part-name-zh"
          required
        />
      </label>

      <label class="field">
        <span>{{ t('parts.form.nameEn') }}</span>
        <input v-model="form.nameEn" type="text" maxlength="200" data-testid="part-name-en" />
      </label>

      <label class="field">
        <span>{{ t('parts.form.price') }}</span>
        <input
          v-model.number="form.price"
          type="number"
          min="0"
          step="0.01"
          data-testid="part-price"
          required
        />
      </label>

      <label class="field">
        <span>{{ t('parts.form.currency') }}</span>
        <input v-model="form.currency" type="text" maxlength="3" data-testid="part-currency" />
      </label>

      <label class="field">
        <span>{{ t('parts.form.cost') }}</span>
        <input
          type="number"
          min="0"
          step="0.01"
          :value="form.cost ?? ''"
          data-testid="part-cost"
          @input="form.cost = toNumberOrNull($event)"
        />
      </label>

      <label class="field">
        <span>{{ t('parts.form.maxDiscount') }}</span>
        <input
          type="number"
          min="0"
          max="100"
          step="0.01"
          :value="form.maxDiscount ?? ''"
          data-testid="part-max-discount"
          @input="form.maxDiscount = toNumberOrNull($event)"
        />
      </label>

      <label class="field">
        <span>{{ t('parts.form.stock') }}</span>
        <input v-model.number="form.stock" type="number" min="0" data-testid="part-stock" />
      </label>

      <label class="field">
        <span>{{ t('parts.form.minStock') }}</span>
        <input
          v-model.number="form.minStock"
          type="number"
          min="0"
          data-testid="part-min-stock"
        />
      </label>

      <label class="field">
        <span>{{ t('parts.form.maxStock') }}</span>
        <input
          type="number"
          min="0"
          :value="form.maxStock ?? ''"
          data-testid="part-max-stock"
          @input="form.maxStock = toNumberOrNull($event)"
        />
      </label>

      <div class="field">
        <span>{{ t('parts.form.icon') }}</span>
        <div class="icon-row">
          <img
            v-if="form.iconUrl"
            :src="assetUrl(form.iconUrl) ?? undefined"
            :alt="form.nameZh"
            class="icon-preview"
          />
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            class="file-input"
            data-testid="part-icon-input"
            @change="onFileChange"
          />
          <button
            type="button"
            class="secondary"
            :disabled="uploading"
            data-testid="upload-icon"
            @click="fileInput?.click()"
          >
            {{ uploading ? t('common.loading') : t('parts.form.uploadIcon') }}
          </button>
          <button
            v-if="form.iconUrl"
            type="button"
            class="danger-link"
            data-testid="remove-icon"
            @click="form.iconUrl = null"
          >
            {{ t('parts.form.removeIcon') }}
          </button>
        </div>
      </div>

      <fieldset class="field field--wide models">
        <legend>{{ t('parts.form.models') }}</legend>
        <p class="hint">{{ t('parts.form.modelsHint') }}</p>
        <div class="models__list">
          <label v-for="model in store.models" :key="model.code" class="checkbox">
            <input
              v-model="form.modelCodes"
              type="checkbox"
              :value="model.code"
              :data-testid="`model-${model.code}`"
            />
            <span>{{ model.code }} · {{ model.nameZh }}</span>
          </label>
        </div>
      </fieldset>

      <div class="actions">
        <button
          type="submit"
          class="primary"
          :disabled="!canSubmit || submitting"
          data-testid="submit-part"
        >
          {{ submitting ? t('common.submitting') : t('parts.form.submit') }}
        </button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.part-form {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.secondary {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: inherit;
  font-size: 13px;
  text-decoration: none;
  cursor: pointer;
}

.error {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: #fdecec;
  color: #b3261e;
  font-size: 13px;
}

.state {
  padding: 32px 0;
  color: var(--color-text-muted);
  text-align: center;
}

.form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
  width: 100%;
  max-width: 1100px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.field--wide {
  grid-column: 1 / -1;
}

.field input,
.field select {
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font: inherit;
}

.field input:disabled {
  background: var(--color-bg);
  color: var(--color-text-muted);
}

.hint {
  color: var(--color-text-muted);
  font-size: 12px;
}

.models {
  margin: 0;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.models legend {
  padding: 0 4px;
  font-size: 13px;
}

.models__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 8px;
}

.checkbox {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.icon-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.icon-preview {
  width: 96px;
  height: 96px;
  border-radius: 10px;
  object-fit: contain;
  background: var(--color-bg);
}

.file-input {
  display: none;
}

.danger-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-danger);
  font-size: 13px;
  cursor: pointer;
}

.actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
}

.primary {
  padding: 10px 20px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-primary-strong);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.primary:disabled {
  background: #b6c4d3;
  cursor: not-allowed;
}
</style>
