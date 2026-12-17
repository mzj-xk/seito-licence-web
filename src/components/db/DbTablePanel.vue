<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { databaseApi } from '@/api/database'
import { errorCodeOf } from '@/api/http'
import PageState from '@/components/PageState.vue'
import type { DbCellValue, DbColumn, DbRow, DbTable } from '@/types/database'

const props = defineProps<{
  table: DbTable
}>()

const { t } = useI18n()

const PAGE_SIZES = [20, 50, 100, 200]

const rows = ref<DbRow[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(50)
const loading = ref(false)
const errorCode = ref<number | null>(null)

const offset = computed(() => (page.value - 1) * pageSize.value)

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    const data = await databaseApi.rows(props.table.name, {
      limit: pageSize.value,
      offset: offset.value,
    })
    rows.value = data.rows
    total.value = data.total
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

function changePage(next: number): void {
  if (next === page.value) {
    return
  }

  page.value = next
  void load()
}

function changePageSize(size: number): void {
  pageSize.value = size
  page.value = 1
  void load()
}

/** 单元格文案：NULL / 布尔值保持数据库原样，其余直接转字符串 */
function cellText(value: DbCellValue | undefined): string {
  if (value === null || value === undefined) {
    return 'NULL'
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false'
  }

  return String(value)
}

/** 列头副标题：数据类型 + 主键标记（技术信息，随数据库原样展示） */
function columnTypeLabel(column: DbColumn): string {
  return column.primaryKey ? `${column.dataType} · PK` : column.dataType
}

/** 列宽按列名长度估算，时间戳与长文本给更宽 */
function columnWidth(column: DbColumn): number {
  if (column.dataType.includes('timestamp') || column.dataType.includes('date')) {
    return 180
  }

  return Math.min(240, Math.max(120, column.name.length * 10 + 60))
}

onMounted(() => {
  void load()
})
</script>

<template>
  <section class="db-panel">
    <header class="db-panel__head">
      <div>
        <h2 class="db-panel__name">{{ table.name }}</h2>
        <p v-if="table.comment" class="db-panel__comment">
          {{ table.comment }}
        </p>
        <p class="db-panel__meta">
          {{ t('db.columns', { count: table.columns.length }) }} ·
          {{ t('db.rows', { count: total }) }}
        </p>
      </div>

      <el-button :icon="Refresh" :loading="loading" data-testid="db-refresh" @click="load">
        {{ t('db.refresh') }}
      </el-button>
    </header>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="total === 0"
      :empty-text="t('db.empty')"
      @retry="load"
    >
      <el-table :data="rows" stripe border class="db-table" data-testid="db-table">
        <el-table-column
          v-for="column in table.columns"
          :key="column.name"
          :min-width="columnWidth(column)"
          show-overflow-tooltip
        >
          <template #header>
            <span class="db-column">
              <span class="db-column__name">{{ column.name }}</span>
              <span class="db-column__type">
                {{ columnTypeLabel(column) }}
              </span>
            </span>
          </template>

          <template #default="{ row }">
            <span :class="['db-cell', { 'db-cell--null': row[column.name] === null }]">
              {{ cellText(row[column.name]) }}
            </span>
          </template>
        </el-table-column>
      </el-table>
    </PageState>

    <el-pagination
      v-if="total > 0"
      class="db-panel__pagination"
      background
      layout="total, sizes, prev, pager, next"
      :total="total"
      :current-page="page"
      :page-size="pageSize"
      :page-sizes="PAGE_SIZES"
      data-testid="db-pagination"
      @current-change="changePage"
      @size-change="changePageSize"
    />
  </section>
</template>

<style scoped>
.db-panel {
  min-width: 0;
}

.db-panel__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 12px;
}

.db-panel__name {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 16px;
  font-weight: 600;
}

.db-panel__comment {
  margin-top: 2px;
  font-size: 13px;
}

.db-panel__meta {
  margin-top: 2px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.db-table {
  width: 100%;
}

.db-column {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.db-column__name {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 600;
}

.db-column__type {
  color: var(--color-text-muted);
  font-size: 11px;
  font-weight: 400;
}

.db-cell {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.db-cell--null {
  color: var(--color-text-muted);
  font-style: italic;
}

.db-panel__pagination {
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
