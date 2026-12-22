<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PageState from '@/components/PageState.vue'
import { useJobStore } from '@/stores/jobs'
import type { HistoryJobStatus } from '@/types/job'

const { t, d } = useI18n()
const store = useJobStore()

const status = computed<HistoryJobStatus>({
  get: () => store.historyStatus,
  set: (value) => void store.loadHistory(value),
})

const statusOptions = computed(() => [
  { label: t('jobs.status.CLOSED'), value: 'CLOSED' },
  { label: t('jobs.status.FOLLOWING'), value: 'FOLLOWING' },
])

onMounted(() => {
  void store.loadHistory()
})
</script>

<template>
  <section class="history">
    <header class="toolbar">
      <div>
        <h1>{{ t('jobs.history.title') }}</h1>
        <p class="subtitle">{{ t('common.subtitle') }}</p>
      </div>

      <el-button
        tag="router-link"
        :to="{ name: 'job-list' }"
        data-testid="back-to-list"
      >
        {{ t('jobs.history.back') }}
      </el-button>
    </header>

    <div class="history__filter">
      <el-segmented
        v-model="status"
        :options="statusOptions"
        data-testid="history-status"
      />
    </div>

    <PageState
      :loading="store.historyLoading"
      :error-code="store.historyErrorCode"
      :empty="store.history.length === 0"
      :empty-text="t('jobs.history.empty')"
      @retry="store.loadHistory()"
    >
      <el-table
        :data="store.history"
        row-key="jobId"
        stripe
        data-testid="history-table"
      >
        <el-table-column :label="t('jobs.history.colJobNo')" min-width="120">
          <template #default="{ row }">
            <RouterLink
              class="job-link"
              :to="{ name: 'job-detail', params: { jobId: row.jobId } }"
            >
              {{ row.jobNo }}
            </RouterLink>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('jobs.history.colShop')"
          prop="shop.name"
          min-width="160"
        />

        <el-table-column
          :label="t('jobs.history.colProblem')"
          prop="problem"
          min-width="220"
          show-overflow-tooltip
        />

        <el-table-column :label="t('jobs.history.colStatus')" width="110">
          <template #default="{ row }">
            <el-tag
              :type="row.status === 'CLOSED' ? 'info' : 'warning'"
              effect="light"
              round
            >
              {{ t(`jobs.status.${row.status}`) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column :label="t('jobs.history.colCreatedAt')" width="140">
          <template #default="{ row }">
            <span class="created">
              {{ row.createdAt ? d(new Date(row.createdAt), 'short') : '—' }}
            </span>
          </template>
        </el-table-column>
      </el-table>
    </PageState>
  </section>
</template>

<style scoped>
.history {
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.toolbar h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.history__filter {
  margin-bottom: 16px;
}

.job-link {
  color: var(--color-primary-strong);
  font-weight: 500;
  text-decoration: none;
}

.job-link:hover {
  text-decoration: underline;
}

.created {
  color: var(--color-text-muted);
}
</style>
