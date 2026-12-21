<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { useI18n } from 'vue-i18n'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { errorCodeOf } from '@/api/http'
import { usePartStore } from '@/stores/parts'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { assetUrl } from '@/utils/asset'
import type { PartSummary } from '@/types/part'

const { t, locale } = useI18n()
const store = usePartStore()

const pendingDelete = ref<PartSummary | null>(null)
const deleting = ref(false)
const actionErrorCode = ref<number | null>(null)
const tableRef = ref<TableInstance>()

let debounceTimer: ReturnType<typeof setTimeout> | undefined

function scheduleLoad(): void {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void store.load()
  }, 300)
}

function formatPrice(part: PartSummary): string {
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: part.currency,
    maximumFractionDigits: 2,
  }).format(part.price)
}

/** 服务端只支持两种排序，表头点击只映射这两个单向状态 */
function onSortChange({
  prop,
  order,
}: {
  prop: string | null
  order: string | null
}): void {
  if (prop === 'code') {
    store.sort = 'code_asc'
    // 再次点击已排序的表头会清空指示器，这里补回唯一合法方向
    if (order === null) {
      tableRef.value?.sort('code', 'ascending')
    }
  } else if (prop === 'minStock') {
    store.sort = 'min_stock_desc'
    if (order === null) {
      tableRef.value?.sort('minStock', 'descending')
    }
  }
}

/** 点型号标签 = 按该型号筛选，直观展示零件与型号的多对多关系 */
function filterByModel(code: string): void {
  store.modelCode = code
}

function askDelete(part: PartSummary): void {
  pendingDelete.value = part
}

async function confirmDelete(): Promise<void> {
  if (!pendingDelete.value) {
    return
  }

  deleting.value = true
  actionErrorCode.value = null

  try {
    await store.remove(pendingDelete.value.code)
    ElMessage.success(t('common.deleted'))
    pendingDelete.value = null
  } catch (error) {
    // 删除失败保留弹窗内容与行数据，并把错误码交给视图展示
    actionErrorCode.value = errorCodeOf(error) ?? 0
  } finally {
    deleting.value = false
  }
}

watch(
  () => [store.keyword, store.modelCode, store.sort],
  () => scheduleLoad(),
)

onMounted(async () => {
  await Promise.all([store.loadModels(), store.load()])
})

onUnmounted(() => {
  clearTimeout(debounceTimer)
})
</script>

<template>
  <main class="part-list">
    <header class="toolbar">
      <div>
        <h1>{{ t('parts.list.title') }}</h1>
        <p class="subtitle">{{ t('parts.list.subtitle') }}</p>
      </div>

      <el-button
        tag="router-link"
        type="primary"
        :to="{ name: 'part-create' }"
        data-testid="create-part"
      >
        {{ t('parts.list.create') }}
      </el-button>
    </header>

    <div class="filters">
      <el-input
        v-model="store.keyword"
        class="search"
        clearable
        :placeholder="t('parts.list.searchPlaceholder')"
        data-testid="part-search"
      />

      <el-select
        v-model="store.modelCode"
        class="model-filter"
        clearable
        fit-input-width
        :teleported="false"
        :placeholder="t('parts.list.allModels')"
        data-testid="model-filter"
      >
        <el-option
          v-for="model in store.models"
          :key="model.code"
          :value="model.code"
          :label="`${model.code} · ${model.nameZh}`"
        />
      </el-select>
    </div>

    <ErrorAlert :code="actionErrorCode" test-id="action-error" />

    <PageState
      :loading="store.loading"
      :error-code="store.errorCode"
      :empty="store.parts.length === 0"
      :empty-text="t('parts.list.empty')"
      @retry="store.load()"
    >
      <el-table
        ref="tableRef"
        :data="store.parts"
        row-key="code"
        stripe
        class="table"
        :default-sort="{ prop: 'minStock', order: 'descending' }"
        data-testid="parts-table"
        @sort-change="onSortChange"
      >
        <el-table-column :label="t('parts.list.icon')" width="104">
          <template #default="{ row }">
            <img
              v-if="row.iconUrl"
              :src="assetUrl(row.iconUrl) ?? undefined"
              :alt="row.nameZh"
              class="icon"
            />
            <span v-else class="icon icon--empty" aria-hidden="true" />
          </template>
        </el-table-column>

        <el-table-column :label="t('parts.list.name')" min-width="200">
          <template #default="{ row }">
            <div class="name">{{ row.nameZh }}</div>
            <div v-if="row.nameEn" class="name-en">{{ row.nameEn }}</div>
          </template>
        </el-table-column>

        <el-table-column
          prop="code"
          :label="t('parts.list.code')"
          width="150"
          sortable="custom"
          :sort-orders="['ascending']"
          label-class-name="sort-asc-only"
        >
          <template #default="{ row }">
            <span class="mono">{{ row.code }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('parts.list.models')" min-width="200">
          <template #default="{ row }">
            <div v-if="row.modelCodes?.length" class="model-tags">
              <el-tag
                v-for="code in row.modelCodes?.slice(0, 2)"
                :key="code"
                size="small"
                effect="plain"
                class="model-tag"
                :data-testid="`model-tag-${row.code}-${code}`"
                @click="filterByModel(code)"
              >
                {{ code }}
              </el-tag>
              <el-tooltip
                v-if="(row.modelCodes?.length ?? 0) > 2"
                :content="row.modelCodes?.join(', ')"
                placement="top"
              >
                <span class="model-more">
                  +{{ (row.modelCodes?.length ?? 0) - 2 }}
                </span>
              </el-tooltip>
            </div>
            <span v-else class="model-none">{{ t('parts.list.noModels') }}</span>
          </template>
        </el-table-column>

        <el-table-column
          prop="minStock"
          :label="t('parts.list.minStock')"
          width="120"
          align="right"
          sortable="custom"
          :sort-orders="['descending']"
          label-class-name="sort-desc-only"
        />

        <el-table-column
          prop="stock"
          :label="t('parts.list.stock')"
          width="100"
          align="right"
        />

        <el-table-column :label="t('parts.list.price')" width="130" align="right">
          <template #default="{ row }">
            <span class="price">{{ formatPrice(row) }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('parts.list.status')" width="110">
          <template #default="{ row }">
            <el-tag
              :type="row.status === 'ACTIVE' ? 'success' : 'info'"
              effect="light"
              round
            >
              {{ t(`parts.status.${row.status}`) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column :label="t('parts.list.actions')" width="150" align="right">
          <template #default="{ row }">
            <el-button
              tag="router-link"
              link
              type="primary"
              :to="{ name: 'part-edit', params: { code: row.code } }"
              :data-testid="`edit-${row.code}`"
            >
              {{ t('parts.list.edit') }}
            </el-button>
            <el-button
              link
              type="danger"
              :data-testid="`delete-${row.code}`"
              @click="askDelete(row)"
            >
              {{ t('parts.list.delete') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </PageState>

    <ConfirmDialog
      :open="pendingDelete !== null"
      :message="
        pendingDelete ? t('parts.confirm.delete', { code: pendingDelete.code }) : ''
      "
      :confirm-label="t('parts.list.delete')"
      :cancel-label="t('common.cancel')"
      :busy="deleting"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />
  </main>
</template>

<style scoped>
.part-list {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}


.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.search {
  flex: 1 1 240px;
  min-width: 200px;
}

.model-filter {
  flex: 0 0 240px;
}

.table {
  width: 100%;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}

/* 服务端只有单向排序，隐藏点不动的反向箭头 */
.table :deep(.sort-asc-only .sort-caret.descending),
.table :deep(.sort-desc-only .sort-caret.ascending) {
  display: none;
}

.model-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.model-tag {
  cursor: pointer;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.model-tag:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.model-more {
  color: var(--color-text-muted);
  font-size: 12px;
  cursor: default;
}

.model-none {
  color: var(--color-text-muted);
  font-size: 12px;
}

.icon {
  display: block;
  width: 72px;
  height: 72px;
  border-radius: 10px;
  object-fit: contain;
  background: var(--color-bg);
}

.icon--empty {
  border: 1px dashed var(--color-border);
}

.name {
  font-weight: 600;
}

.name-en {
  color: var(--color-text-muted);
  font-size: 12px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
}

.price {
  font-variant-numeric: tabular-nums;
}
</style>
