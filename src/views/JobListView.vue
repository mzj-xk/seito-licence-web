<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useJobStore } from '@/stores/jobs'
import PageState from '@/components/PageState.vue'
import { staffLabel } from '@/utils/staff'
import { JobStatus } from '@/types/job'
import type { JobCategory, JobDetail, JobStatus as JobStatusValue } from '@/types/job'

const { t, d } = useI18n()
const store = useJobStore()

const CATEGORY_ORDER: JobCategory[] = ['urgent', 'booked_today', 'normal']

const STATUS_OPTIONS = computed(() => [
  { label: t('jobs.status.OPEN'), value: JobStatus.Open },
  { label: t('jobs.status.CLOSED'), value: JobStatus.Closed },
  { label: t('jobs.status.FINISHED'), value: JobStatus.Finished },
])

const status = ref<JobStatusValue>(JobStatus.Open)
const selectedCategory = ref<JobCategory | 'all'>('all')

const counts = computed(() => {
  const result = new Map<JobCategory, number>()

  for (const job of store.jobs) {
    result.set(job.category, (result.get(job.category) ?? 0) + 1)
  }

  return result
})

const visibleJobs = computed(() =>
  selectedCategory.value === 'all'
    ? store.jobs
    : store.jobs.filter((job) => job.category === selectedCategory.value),
)

onMounted(() => {
  void store.load(status.value)
})

function selectCategory(category: JobCategory | 'all'): void {
  selectedCategory.value = category
}

function changeStatus(value: JobStatusValue): void {
  status.value = value
  selectedCategory.value = 'all'
  void store.load(value)
}

function arrivalText(job: JobDetail): string {
  if (!job.expectedArriveAt || job.category !== 'booked_today') {
    return ''
  }

  return d(new Date(job.expectedArriveAt), 'long')
}
</script>

<template>
  <main class="job-list">
    <header class="toolbar">
      <div>
        <h1>{{ t('jobs.list.title') }}</h1>
        <p class="subtitle">
          {{ t('common.subtitle') }} ·
          {{ t('jobs.list.total', { count: store.total }) }}
        </p>
      </div>

      <div class="toolbar__actions">
        <el-button
          tag="router-link"
          :to="{ name: 'job-history' }"
          data-testid="open-history"
        >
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
        :model-value="status"
        :options="STATUS_OPTIONS"
        data-testid="job-status-filter"
        @update:model-value="changeStatus"
      />
    </div>

    <nav class="category-bar" data-testid="category-bar">
      <button
        type="button"
        :class="['chip', { 'chip--active': selectedCategory === 'all' }]"
        :aria-pressed="selectedCategory === 'all'"
        data-testid="category-chip-all"
        @click="selectCategory('all')"
      >
        {{ t('jobs.list.allCategories') }}
        <span class="chip__count">{{ store.jobs.length }}</span>
      </button>

      <button
        v-for="category in CATEGORY_ORDER"
        :key="category"
        type="button"
        :class="[
          'chip',
          `chip--${category}`,
          { 'chip--active': selectedCategory === category },
        ]"
        :aria-pressed="selectedCategory === category"
        :data-testid="`category-chip-${category}`"
        @click="selectCategory(category)"
      >
        <span class="chip__dot" aria-hidden="true" />
        {{ t(`jobs.category.${category}`) }}
        <span class="chip__count">{{ counts.get(category) ?? 0 }}</span>
      </button>
    </nav>

    <PageState
      :loading="store.loading"
      :error-code="store.errorCode"
      :empty="store.jobs.length === 0"
      :empty-text="t('jobs.list.empty')"
      @retry="store.load(status)"
    >
      <el-empty
        v-if="visibleJobs.length === 0"
        :description="t('jobs.list.emptyCategory')"
        :image-size="96"
        data-testid="empty-category"
      />

      <ul v-else class="cards">
        <li
          v-for="job in visibleJobs"
          :key="job.jobId"
          :class="['card', `card--${job.category}`]"
          :data-testid="`job-${job.jobNo}`"
        >
          <div class="card__head">
            <RouterLink
              class="card__no"
              :to="{ name: 'job-detail', params: { jobId: job.jobId } }"
            >
              {{ job.jobNo }}
            </RouterLink>
            <el-tag type="info" effect="light" size="small" round>
              {{ t(`jobs.category.${job.category}`) }}
            </el-tag>
          </div>

          <p class="card__shop">{{ job.shop.name }}</p>
          <p class="card__problem">{{ job.problem }}</p>

          <p class="card__meta">
            <span data-testid="job-assignee">
              {{ t('jobs.list.assignee') }}: {{ staffLabel(job.assignee) }}
            </span>
            <span class="card__arrival" data-testid="expected-arrive">
              {{ t('jobs.list.expectedArrive') }}:
              <span
                v-if="arrivalText(job) !== ''"
                class="card__arrival-value"
                data-testid="expected-arrive-value"
              >
                {{ arrivalText(job) }}
              </span>
            </span>
          </p>
        </li>
      </ul>
    </PageState>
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
  margin-bottom: 12px;
}

.category-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  font-size: 13px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.chip:hover {
  border-color: var(--color-border-hover, #b8c4cf);
}

.chip--active {
  border-color: var(--color-primary-strong);
  background: #eaf2fb;
  color: var(--color-primary-strong);
  font-weight: 600;
  box-shadow: 0 1px 2px rgb(15 53 87 / 8%);
}

.chip__count {
  padding: 0 6px;
  border-radius: 999px;
  background: rgb(15 53 87 / 8%);
  font-size: 12px;
  font-weight: 400;
}

.chip__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #9e9e9e;
}

.chip--urgent .chip__dot {
  background: var(--job-urgent-border);
}

.chip--booked_today .chip__dot {
  background: var(--job-booked-today-border);
}

.chip--normal .chip__dot {
  background: var(--job-normal-border);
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

.card--normal {
  border-color: var(--job-normal-border);
  background: var(--job-normal-bg);
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .chip {
    transition: none;
  }

  .card:hover {
    transform: none;
  }
}
</style>
