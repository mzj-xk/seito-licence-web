<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { partsApi } from '@/api/parts'
import { uploadsApi } from '@/api/uploads'
import { usePartStore } from '@/stores/parts'
import { assetUrl } from '@/utils/asset'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { PartStatus } from '@/types/part'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = usePartStore()

const codeParam = computed(() =>
  typeof route.params.code === 'string' ? route.params.code : '',
)
const isEdit = computed(() => codeParam.value !== '')

const formRef = ref<FormInstance>()
const form = reactive({
  code: '',
  nameZh: '',
  nameEn: '',
  stock: 0,
  minStock: 0,
  maxStock: null as number | null,
  price: null as number | null,
  cost: null as number | null,
  maxDiscount: null as number | null,
  currency: 'HKD',
  iconUrl: null as string | null,
  status: PartStatus.Active as PartStatus,
  modelCodes: [] as string[],
})

const rules = computed<FormRules<typeof form>>(() => ({
  code: [
    { required: true, message: t('validation.required'), trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_-]{1,16}$/,
      message: t('validation.code'),
      trigger: 'blur',
    },
  ],
  nameZh: [
    { required: true, message: t('validation.required'), trigger: 'blur' },
  ],
  price: [
    { required: true, message: t('validation.required'), trigger: 'change' },
    {
      type: 'number',
      min: 0,
      message: t('validation.min', { min: 0 }),
      trigger: 'change',
    },
  ],
  currency: [
    { pattern: /^[A-Za-z]{3}$/, message: t('validation.currency'), trigger: 'blur' },
  ],
  maxDiscount: [
    {
      type: 'number',
      min: 0,
      max: 100,
      message: t('validation.max', { max: 100 }),
      trigger: 'change',
    },
  ],
}))

const statusOptions = computed(() => [
  { value: PartStatus.Active, label: t('parts.status.ACTIVE') },
  { value: PartStatus.Discontinued, label: t('parts.status.DISCONTINUED') },
])

const loading = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const errorCode = ref<number | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const canSubmit = computed(
  () =>
    form.nameZh.trim() !== '' &&
    form.price !== null &&
    form.price >= 0 &&
    (isEdit.value || form.code.trim() !== ''),
)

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
  if (submitting.value) {
    return
  }

  const valid = await formRef.value?.validate().catch(() => false)

  if (!valid) {
    return
  }

  submitting.value = true
  errorCode.value = null

  const shared = {
    nameZh: form.nameZh.trim(),
    stock: form.stock,
    minStock: form.minStock,
    price: form.price ?? 0,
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

    ElMessage.success(t('common.saved'))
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

    <ErrorAlert :code="errorCode" test-id="form-error" />

    <PageState
      :loading="loading"
      :error-code="null"
      :empty="false"
      @retry="loadPart()"
    >
      <el-form
        ref="formRef"
        class="form"
        :model="form"
        :rules="rules"
        label-position="top"
        novalidate
        @submit.prevent="submit"
      >
        <el-form-item :label="t('parts.form.code')" prop="code">
          <div class="stack">
            <el-input
              v-model="form.code"
              :maxlength="16"
              :disabled="isEdit"
              data-testid="part-code"
            />
            <p v-if="!isEdit" class="hint">{{ t('parts.form.codeHint') }}</p>
          </div>
        </el-form-item>

        <el-form-item :label="t('parts.form.status')" prop="status">
          <el-select
            v-model="form.status"
            class="control"
              data-testid="part-status"
          >
            <el-option
              v-for="option in statusOptions"
              :key="option.value"
              :value="option.value"
              :label="option.label"
            />
          </el-select>
        </el-form-item>

        <el-form-item :label="t('parts.form.nameZh')" prop="nameZh">
          <el-input
            v-model="form.nameZh"
            :maxlength="200"
            data-testid="part-name-zh"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.nameEn')" prop="nameEn">
          <el-input
            v-model="form.nameEn"
            :maxlength="200"
            data-testid="part-name-en"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.price')" prop="price">
          <el-input-number
            v-model="form.price"
            class="control"
            :min="0"
            :step="0.01"
            :precision="2"
            controls-position="right"
            align="left"
            data-testid="part-price"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.currency')" prop="currency">
          <el-input
            v-model="form.currency"
            :maxlength="3"
            data-testid="part-currency"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.cost')" prop="cost">
          <el-input-number
            v-model="form.cost"
            class="control"
            :min="0"
            :step="0.01"
            :precision="2"
            controls-position="right"
            align="left"
            data-testid="part-cost"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.maxDiscount')" prop="maxDiscount">
          <el-input-number
            v-model="form.maxDiscount"
            class="control"
            :min="0"
            :max="100"
            :step="0.01"
            :precision="2"
            controls-position="right"
            align="left"
            data-testid="part-max-discount"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.stock')" prop="stock">
          <el-input-number
            v-model="form.stock"
            class="control"
            :min="0"
            :step="1"
            :precision="0"
            controls-position="right"
            align="left"
            data-testid="part-stock"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.minStock')" prop="minStock">
          <el-input-number
            v-model="form.minStock"
            class="control"
            :min="0"
            :step="1"
            :precision="0"
            controls-position="right"
            align="left"
            data-testid="part-min-stock"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.maxStock')" prop="maxStock">
          <el-input-number
            v-model="form.maxStock"
            class="control"
            :min="0"
            :step="1"
            :precision="0"
            controls-position="right"
            align="left"
            data-testid="part-max-stock"
          />
        </el-form-item>

        <el-form-item :label="t('parts.form.icon')" prop="iconUrl">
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
            <el-button
              :disabled="uploading"
              :loading="uploading"
              data-testid="upload-icon"
              @click="fileInput?.click()"
            >
              {{ t('parts.form.uploadIcon') }}
            </el-button>
            <el-button
              v-if="form.iconUrl"
              link
              type="danger"
              data-testid="remove-icon"
              @click="form.iconUrl = null"
            >
              {{ t('parts.form.removeIcon') }}
            </el-button>
          </div>
        </el-form-item>

        <el-form-item
          class="field--wide"
          :label="t('parts.form.models')"
          prop="modelCodes"
        >
          <div class="stack">
            <p class="hint">{{ t('parts.form.modelsHint') }}</p>
            <el-checkbox-group v-model="form.modelCodes" class="models">
              <el-checkbox
                v-for="model in store.models"
                :key="model.code"
                :value="model.code"
                :data-testid="`model-${model.code}`"
              >
                {{ model.code }} · {{ model.nameZh }}
              </el-checkbox>
            </el-checkbox-group>
          </div>
        </el-form-item>

        <div class="actions">
          <el-button
            native-type="submit"
            type="primary"
            :disabled="!canSubmit || submitting"
            :loading="submitting"
            data-testid="submit-part"
          >
            {{ submitting ? t('common.submitting') : t('parts.form.submit') }}
          </el-button>
        </div>
      </el-form>
    </PageState>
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

.form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  /* 行距留出 el-form-item 行内错误提示的位置 */
  gap: 26px 16px;
  width: 100%;
  max-width: 1100px;
}

/* 栅格已用 gap 控制间距，去掉 el-form-item 自带的下外边距 */
.form .el-form-item {
  margin-bottom: 0;
}

.field--wide {
  grid-column: 1 / -1;
}

.form .control {
  width: 100%;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.hint {
  color: var(--color-text-muted);
  font-size: 12px;
}

.models {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  width: 100%;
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

.actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
}
</style>
