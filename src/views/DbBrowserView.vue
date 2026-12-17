<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { databaseApi } from '@/api/database'
import { errorCodeOf } from '@/api/http'
import PageState from '@/components/PageState.vue'
import DbTablePanel from '@/components/db/DbTablePanel.vue'
import type { DbTable } from '@/types/database'

const { t } = useI18n()

const tables = ref<DbTable[]>([])
const loading = ref(false)
const errorCode = ref<number | null>(null)
const keyword = ref('')
const activeTable = ref('')

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()

  return kw ? tables.value.filter((table) => table.name.toLowerCase().includes(kw)) : tables.value
})

const active = computed(
  () => filtered.value.find((table) => table.name === activeTable.value) ?? null,
)

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    tables.value = await databaseApi.tables()
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

function selectTable(name: string): void {
  activeTable.value = name
}

/** 当前选中的表被搜索过滤掉时，自动落到第一张可见的表 */
watch(filtered, (list) => {
  if (!list.some((table) => table.name === activeTable.value)) {
    activeTable.value = list[0]?.name ?? ''
  }
})

onMounted(() => {
  void load()
})
</script>

<template>
  <main class="db-browser">
    <header class="toolbar">
      <div class="toolbar__title">
        <h1 class="toolbar__heading">
          {{ t('db.title') }}
          <el-tag type="warning" effect="plain" round size="small">
            {{ t('db.debugOnly') }}
          </el-tag>
        </h1>
        <p class="subtitle">{{ t('db.subtitle') }}</p>
      </div>

      <div class="toolbar__actions">
        <el-input
          v-model="keyword"
          class="search"
          clearable
          :prefix-icon="Search"
          :placeholder="t('db.searchPlaceholder')"
          data-testid="db-search"
        />
        <el-button :icon="Refresh" :loading="loading" data-testid="db-reload" @click="load">
          {{ t('db.refresh') }}
        </el-button>
      </div>
    </header>

    <el-alert class="notice" type="info" :closable="false" show-icon :title="t('db.readOnly')" />

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="filtered.length === 0"
      :empty-text="t('db.noTables')"
      @retry="load"
    >
      <div class="db-layout">
        <aside class="db-side">
          <p class="db-side__head">
            {{ t('db.tableCount', { count: filtered.length }) }}
          </p>

          <el-scrollbar class="db-side__scroll">
            <el-menu
              :default-active="activeTable"
              class="db-menu"
              data-testid="db-table-list"
              @select="selectTable"
            >
              <el-menu-item
                v-for="table in filtered"
                :key="table.name"
                :index="table.name"
                :data-testid="`db-table-${table.name}`"
              >
                <el-tooltip
                  :content="table.comment ?? ''"
                  :disabled="!table.comment"
                  placement="right"
                  :show-after="300"
                >
                  <span class="db-menu__name">{{ table.name }}</span>
                </el-tooltip>
                <span class="db-menu__count">{{ table.rowCount }}</span>
              </el-menu-item>
            </el-menu>
          </el-scrollbar>
        </aside>

        <section class="db-main">
          <DbTablePanel v-if="active" :key="active.name" :table="active" />
          <el-empty v-else :description="t('db.noTables')" :image-size="96" />
        </section>
      </div>
    </PageState>
  </main>
</template>

<style scoped>
.db-browser {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 12px;
}

.toolbar__heading {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 22px;
}

.subtitle {
  margin-top: 4px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.toolbar__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.search {
  width: 220px;
}

.notice {
  margin-bottom: 16px;
}

/* 左表名、右数据：左侧固定宽度并随页面滚动吸附，右侧占满剩余空间 */
.db-layout {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  align-items: start;
  gap: 16px;
}

.db-side {
  position: sticky;
  top: 80px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.db-side__head {
  padding: 10px 16px;
  border-bottom: 1px solid var(--color-hairline);
  color: var(--color-text-muted);
  font-size: 12px;
}

.db-side__scroll {
  max-height: calc(100vh - 280px);
}

/* 沿用顶栏导航的胶囊选中态，和其余页面保持一致 */
.db-menu {
  padding: 6px;
  border-right: none;
  background: transparent;
}

.db-menu :deep(.el-menu-item) {
  height: 40px;
  margin-bottom: 2px;
  padding: 0 10px;
  border-radius: 10px;
  color: var(--color-text-muted);
}

.db-menu :deep(.el-menu-item:hover) {
  background: rgb(15 53 87 / 6%);
  color: var(--color-text);
}

.db-menu :deep(.el-menu-item.is-active) {
  background: rgb(13 99 165 / 10%);
  color: var(--color-primary-strong);
  font-weight: 600;
}

.db-menu__name {
  overflow: hidden;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-menu__count {
  flex: none;
  margin-left: auto;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 18px;
}

@media (max-width: 900px) {
  .db-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .db-side {
    position: static;
  }

  .db-side__scroll {
    max-height: 240px;
  }
}

@media (max-width: 640px) {
  .search {
    width: 100%;
  }
}
</style>
