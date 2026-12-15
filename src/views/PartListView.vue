<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { errorCodeOf } from '@/api/http'
import { usePartStore } from '@/stores/parts'
import { assetUrl } from '@/utils/asset'
import { errorMessageKey } from '@/utils/error-message'
import { PART_SORTS, type PartSort, type PartSummary } from '@/types/part'

const { t, locale } = useI18n()
const store = usePartStore()

const pendingDelete = ref<PartSummary | null>(null)
const deleting = ref(false)
const actionErrorCode = ref<number | null>(null)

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

      <RouterLink
        class="primary"
        :to="{ name: 'part-create' }"
        data-testid="create-part"
      >
        {{ t('parts.list.create') }}
      </RouterLink>
    </header>

    <div class="filters">
      <input
        v-model="store.keyword"
        type="search"
        class="search"
        data-testid="part-search"
        :placeholder="t('parts.list.searchPlaceholder')"
      />

      <select v-model="store.modelCode" data-testid="model-filter">
        <option value="">{{ t('parts.list.allModels') }}</option>
        <option v-for="model in store.models" :key="model.code" :value="model.code">
          {{ model.code }} · {{ model.nameZh }}
        </option>
      </select>

      <div class="sort" role="group" :aria-label="t('parts.list.sort')">
        <button
          v-for="option in PART_SORTS"
          :key="option"
          type="button"
          :class="['sort__button', { 'sort__button--active': store.sort === option }]"
          :aria-pressed="store.sort === option"
          :data-testid="`sort-${option}`"
          @click="store.sort = option as PartSort"
        >
          {{ t(`parts.list.sort_${option}`) }}
        </button>
      </div>
    </div>

    <p v-if="actionErrorCode !== null" class="error" data-testid="action-error">
      {{ t(errorMessageKey(actionErrorCode)) }}
    </p>

    <p v-if="store.loading" class="state" data-testid="loading">
      {{ t('common.loading') }}
    </p>

    <div v-else-if="store.errorCode !== null" class="state" data-testid="error">
      <p>{{ t(errorMessageKey(store.errorCode)) }}</p>
      <button type="button" class="secondary" @click="store.load()">
        {{ t('common.retry') }}
      </button>
    </div>

    <p v-else-if="store.parts.length === 0" class="state" data-testid="empty">
      {{ t('parts.list.empty') }}
    </p>

    <div v-else class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th class="col-icon">{{ t('parts.list.icon') }}</th>
            <th>{{ t('parts.list.name') }}</th>
            <th>{{ t('parts.list.code') }}</th>
            <th class="col-num">{{ t('parts.list.minStock') }}</th>
            <th class="col-num">{{ t('parts.list.stock') }}</th>
            <th class="col-num">{{ t('parts.list.price') }}</th>
            <th>{{ t('parts.list.status') }}</th>
            <th class="col-actions">{{ t('parts.list.actions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="part in store.parts" :key="part.code" :data-testid="`part-${part.code}`">
            <td class="col-icon">
              <img
                v-if="part.iconUrl"
                :src="assetUrl(part.iconUrl) ?? undefined"
                :alt="part.nameZh"
                class="icon"
              />
              <span v-else class="icon icon--empty" aria-hidden="true" />
            </td>
            <td>
              <div class="name">{{ part.nameZh }}</div>
              <div v-if="part.nameEn" class="name-en">{{ part.nameEn }}</div>
            </td>
            <td class="mono">{{ part.code }}</td>
            <td class="col-num">{{ part.minStock }}</td>
            <td class="col-num">{{ part.stock }}</td>
            <td class="col-num">{{ formatPrice(part) }}</td>
            <td>
              <span :class="['status', `status--${part.status.toLowerCase()}`]">
                {{ t(`parts.status.${part.status}`) }}
              </span>
            </td>
            <td class="col-actions">
              <RouterLink
                :to="{ name: 'part-edit', params: { code: part.code } }"
                :data-testid="`edit-${part.code}`"
              >
                {{ t('parts.list.edit') }}
              </RouterLink>
              <button
                type="button"
                class="danger-link"
                :data-testid="`delete-${part.code}`"
                @click="askDelete(part)"
              >
                {{ t('parts.list.delete') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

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

.primary {
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-primary-strong);
  color: #fff;
  font-size: 14px;
  text-decoration: none;
}

.secondary {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font-size: 13px;
  cursor: pointer;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.search,
.filters select {
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font-size: 14px;
}

.search {
  flex: 1 1 240px;
  min-width: 200px;
}

.sort {
  display: inline-flex;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.sort__button {
  padding: 8px 12px;
  border: 0;
  background: var(--color-surface);
  font-size: 13px;
  cursor: pointer;
}

.sort__button + .sort__button {
  border-left: 1px solid var(--color-border);
}

.sort__button--active {
  background: #eaf2fb;
  color: var(--color-primary-strong);
  font-weight: 600;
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

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.table th,
.table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: middle;
}

.table thead th {
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.table tbody tr:last-child td {
  border-bottom: 0;
}

.col-icon {
  width: 96px;
}

.col-num {
  text-align: right;
  white-space: nowrap;
}

.col-actions {
  white-space: nowrap;
  text-align: right;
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
  background: var(--color-bg);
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

.status {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
}

.status--active {
  background: #e7f4e8;
  color: #2e7d32;
}

.status--discontinued {
  background: #f0f0f0;
  color: #616161;
}

.col-actions a {
  margin-right: 12px;
  font-size: 13px;
}

.danger-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-danger);
  font-size: 13px;
  cursor: pointer;
}
</style>
