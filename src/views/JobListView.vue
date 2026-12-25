<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useJobStore } from '@/stores/jobs'
import PageState from '@/components/PageState.vue'
import { staffLabel } from '@/utils/staff'
import { JobStatus } from '@/types/job'
import type { JobDetail, JobStatus as JobStatusValue } from '@/types/job'

const { t, d } = useI18n()
const store = useJobStore()

type StatusFilter = JobStatusValue | 'ALL'

const statusOptions = computed(() => [
  { label: t('jobs.list.allStatuses'), value: 'ALL' },
  { label: t('jobs.status.OPEN'), value: JobStatus.Open },
  { label: t('jobs.status.SCHEDULE'), value: JobStatus.Schedule },
  { label: t('jobs.status.FOLLOWING'), value: JobStatus.Following },
  { label: t('jobs.status.CLOSED'), value: JobStatus.Closed },
])

const page = ref(1)
const pageSize = ref(50)
const search = ref('')

/** 工单号 / 门店名称筛选（仅过滤当前页已加载的数据，不改接口） */
const visibleJobs = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  if (!keyword) {
    return store.jobs
  }

  return store.jobs.filter(
    (job) =>
      job.jobNo.toLowerCase().includes(keyword) || job.shop.name.toLowerCase().includes(keyword),
  )
})

onMounted(() => {
  void store.loadAll('ALL', 1, pageSize.value)
})

function changeStatus(value: StatusFilter): void {
  page.value = 1
  void store.loadAll(value, 1, pageSize.value)
}

function changePage(value: number): void {
  page.value = value
  void store.loadAll(store.allStatus, value, pageSize.value)
}

function changePageSize(value: number): void {
  pageSize.value = value
  page.value = 1
  void store.loadAll(store.allStatus, 1, value)
}

function retry(): void {
  void store.loadAll(store.allStatus, page.value, pageSize.value)
}

function arrivalText(job: JobDetail): string {
  return job.expectedArriveAt ? d(new Date(job.expectedArriveAt), 'long') : ''
}
</script>

<template>
  <main class="job-list">
    <header class="toolbar">
      <div>
        <h1>{{ t('jobs.list.title') }}</h1>
        <p class="subtitle">
          {{ t('common.subtitle') }} ·
          {{ t('jobs.list.total', { count: store.allTotal }) }}
        </p>
      </div>

      <div class="toolbar__actions">
        <el-button tag="router-link" :to="{ name: 'job-history' }" data-testid="open-history">
          {{ t('jobs.history.entry') }}
        </el-button>
        <el-button
          tag="router-link"
          type="primary"
          :to="{ name: 'job-create' }"
          data-testid="create-job"
        >
          {{ t('jobs.list.create') }}
        </el-button>
      </div>
    </header>

    <div class="status-bar">
      <el-segmented
        :model-value="store.allStatus"
        :options="statusOptions"
        data-testid="job-status-filter"
        @update:model-value="changeStatus"
      />
      <el-input
        v-model="search"
        class="status-bar__search"
        :placeholder="t('jobs.list.searchPlaceholder')"
        clearable
        data-testid="job-search"
      />
    </div>

    <PageState
      :loading="store.loading"
      :error-code="store.errorCode"
      :empty="visibleJobs.length === 0"
      :empty-text="search.trim() ? t('jobs.list.emptySearch') : t('jobs.list.empty')"
      @retry="retry"
    >
      <ul class="cards">
        <li
          v-for="job in visibleJobs"
          :key="job.jobId"
          :class="['card', `card--${job.category}`]"
          :data-testid="`job-${job.jobNo}`"
        >
          <div class="card__head">
            <RouterLink class="card__no" :to="{ name: 'job-detail', params: { jobId: job.jobId } }">
              {{ job.jobNo }}
            </RouterLink>
            <div class="card__tags">
              <el-tag
                :type="
                  job.status === 'OPEN'
                    ? 'primary'
                    : job.status === 'FOLLOWING'
                      ? 'warning'
                      : 'info'
                "
                effect="light"
                size="small"
                round
              >
                {{ t(`jobs.status.${job.status}`) }}
              </el-tag>
              <el-tag type="info" effect="plain" size="small" round>
                {{ t(`jobs.category.${job.category}`) }}
              </el-tag>
            </div>
          </div>

          <p class="card__shop">{{ job.shop.name }}</p>
          <p class="card__problem">{{ job.problem }}</p>

          <p class="card__meta">
            <span data-testid="job-assignee">
              {{ t('jobs.list.assignee') }}: {{ staffLabel(job.assignee) }}
            </span>
            <span v-if="job.expectedArriveAt" class="card__arrival" data-testid="expected-arrive">
              {{ t('jobs.list.expectedArrive') }}:
              <span class="card__arrival-value" data-testid="expected-arrive-value">
                {{ arrivalText(job) }}
              </span>
            </span>
          </p>
        </li>
      </ul>
    </PageState>

    <el-pagination
      v-if="store.allTotal > 0"
      class="pager"
      background
      layout="total, sizes, prev, pager, next"
      :total="store.allTotal"
      :current-page="page"
      :page-size="pageSize"
      :page-sizes="[20, 50, 100]"
      data-testid="job-pagination"
      @current-change="changePage"
      @size-change="changePageSize"
    />
  </main>
</template>

<style scoped>
.job-list {
  width: 100%;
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
  color: var(--color-text-muted, #6b7280);
  font-size: 13px;
}

.toolbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.status-bar__search {
  width: 260px;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  position: relative;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-left-width: 4px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  cursor: pointer;
  transition:
    box-shadow 0.18s ease,
    transform 0.18s ease,
    border-color 0.18s ease;
}

.card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-1px);
}

.card:focus-within {
  outline: 2px solid var(--color-primary-strong);
  outline-offset: 2px;
}

.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.card__tags {
  display: flex;
  gap: 6px;
}

.card__no {
  color: var(--color-primary-strong);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  text-decoration: none;
}

/* 让整张卡片都可点击：链接的伪元素铺满卡片 */
.card__no::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
}

.card__shop {
  margin: 8px 0 0;
  font-size: 14px;
  font-weight: 500;
}

.card__problem {
  margin: 4px 0 0;
  color: #374151;
  font-size: 14px;
}

.card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 10px 0 0;
  color: var(--color-text-muted, #6b7280);
  font-size: 12px;
}

.card--urgent {
  border-color: var(--job-urgent-border);
  background: var(--job-urgent-bg);
}

.card--booked_today {
  border-color: var(--job-booked-today-border);
  background: var(--job-booked-today-bg);
}

.card--no_ma {
  border-color: var(--job-no-ma-border);
  background: var(--job-no-ma-bg);
}

.card--booked_future {
  border-color: var(--job-booked-future-border);
  background: var(--job-booked-future-bg);
}

.card--normal {
  border-color: var(--job-normal-border);
  background: var(--job-normal-bg);
}

.pager {
  margin-top: 20px;
  justify-content: flex-end;
}

@media (prefers-reduced-motion: reduce) {
  .card {
    transition: none;
  }

  .card:hover {
    transform: none;
  }
}
</style>
