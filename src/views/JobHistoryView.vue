<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PageState from '@/components/PageState.vue'
import { useJobStore } from '@/stores/jobs'

const { t, d } = useI18n()
const store = useJobStore()

onMounted(() => {
  void store.loadHistory()
})
</script>

<template>
  <main class="history">
    <header class="toolbar">
      <div>
        <h1>{{ t('jobs.history.title') }}</h1>
        <p class="subtitle">{{ t('common.subtitle') }}</p>
      </div>

      <RouterLink
        class="secondary"
        :to="{ name: 'job-list' }"
        data-testid="back-to-list"
      >
        {{ t('jobs.history.back') }}
      </RouterLink>
    </header>

    <PageState
      :loading="store.historyLoading"
      :error-code="store.historyErrorCode"
      :empty="store.history.length === 0"
      :empty-text="t('jobs.history.empty')"
      @retry="store.loadHistory()"
    >
      <div class="table-wrap">
        <table class="table" data-testid="history-table">
          <thead>
            <tr>
              <th>{{ t('jobs.history.colJobNo') }}</th>
              <th>{{ t('jobs.history.colShop') }}</th>
              <th>{{ t('jobs.history.colProblem') }}</th>
              <th>{{ t('jobs.history.colStatus') }}</th>
              <th>{{ t('jobs.history.colUpdatedAt') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="job in store.history"
              :key="job.jobId"
              :data-testid="`history-${job.jobNo}`"
            >
              <td>
                <RouterLink
                  :to="{ name: 'job-detail', params: { jobId: job.jobId } }"
                >
                  {{ job.jobNo }}
                </RouterLink>
              </td>
              <td>{{ job.shop.name }}</td>
              <td class="problem">{{ job.problem }}</td>
              <td>
                <span :class="['status', `status--${job.status.toLowerCase()}`]">
                  {{ t(`jobs.status.${job.status}`) }}
                </span>
              </td>
              <td class="updated">
                {{ d(new Date(job.updatedAt), 'short') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </PageState>
  </main>
</template>

<style scoped>
.history {
  padding: 24px;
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
  font-size: 22px;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--color-text-muted, #6b7280);
  font-size: 13px;
}

.secondary {
  padding: 6px 12px;
  border: 1px solid var(--color-border, #d1d5db);
  border-radius: var(--radius-sm, 8px);
  color: inherit;
  font-size: 13px;
  text-decoration: none;
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border, #e5e7eb);
  border-radius: var(--radius-sm, 8px);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.table th,
.table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-border, #eef2f7);
  text-align: left;
  white-space: nowrap;
}

.table th {
  background: var(--color-surface-muted, #f8fafc);
  font-weight: 600;
}

.problem {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.updated {
  color: var(--color-text-muted, #6b7280);
}

.status {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
}

.status--cancelled {
  background: #fdecec;
  color: #b3261e;
}

.status--completed {
  background: #edf7ee;
  color: #2e7d32;
}
</style>
