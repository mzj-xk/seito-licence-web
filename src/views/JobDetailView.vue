<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { jobsApi } from '@/api/jobs'
import { useJobStore } from '@/stores/jobs'
import type { JobDetail, JobStatus } from '@/types/job'

const { t, d } = useI18n()
const route = useRoute()
const store = useJobStore()

const job = ref<JobDetail | null>(null)
const loading = ref(false)
const changing = ref(false)
const errorCode = ref<number | null>(null)

const menuRef = ref<HTMLDetailsElement | null>(null)
const confirmCancelButton = ref<HTMLButtonElement | null>(null)
const pendingStatus = ref<JobStatus | null>(null)

const confirmText = computed(() => {
  switch (pendingStatus.value) {
    case 'COMPLETED':
      return t('jobs.actions.confirmComplete')
    case 'CANCELLED':
      return t('jobs.actions.confirmCancel')
    case 'OPEN':
      return t('jobs.actions.confirmReopen')
    default:
      return ''
  }
})

function formatDateTime(iso: string | null): string {
  return iso ? d(new Date(iso), 'long') : t('jobs.detail.notSet')
}

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    job.value = await jobsApi.get(String(route.params.jobId))
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

function closeMenu(): void {
  if (menuRef.value) {
    menuRef.value.open = false
  }
}

function askStatus(status: JobStatus): void {
  closeMenu()
  pendingStatus.value = status
  void nextTick(() => confirmCancelButton.value?.focus())
}

function closeConfirm(): void {
  pendingStatus.value = null
}

async function confirmStatus(): Promise<void> {
  const status = pendingStatus.value

  if (!status) {
    return
  }

  pendingStatus.value = null
  changing.value = true
  errorCode.value = null

  try {
    job.value = await store.changeStatus(job.value?.jobId ?? '', status)
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    changing.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="job-detail">
    <header class="toolbar">
      <h1>{{ t('jobs.detail.title') }}</h1>

      <div class="toolbar__actions">
        <RouterLink class="secondary" :to="{ name: 'job-list' }">
          {{ t('jobs.detail.backToList') }}
        </RouterLink>

        <details v-if="job" ref="menuRef" class="menu">
          <summary
            class="secondary menu__trigger"
            :aria-label="t('jobs.actions.more')"
            data-testid="job-actions-trigger"
          >
            ⋯
          </summary>

          <ul class="menu__list">
            <li v-if="job.status === 'OPEN'">
              <button
                type="button"
                data-testid="complete-job"
                @click="askStatus('COMPLETED')"
              >
                {{ t('jobs.actions.complete') }}
              </button>
            </li>
            <li v-if="job.status === 'OPEN'">
              <button
                type="button"
                class="menu__danger"
                data-testid="cancel-job"
                @click="askStatus('CANCELLED')"
              >
                {{ t('jobs.actions.cancel') }}
              </button>
            </li>
            <li v-if="job.status !== 'OPEN'">
              <button
                type="button"
                data-testid="reopen-job"
                @click="askStatus('OPEN')"
              >
                {{ t('jobs.actions.reopen') }}
              </button>
            </li>
          </ul>
        </details>
      </div>
    </header>

    <p v-if="loading" class="state">{{ t('common.loading') }}</p>

    <div v-else-if="errorCode !== null && !job" class="state">
      <p>{{ t('common.error') }}</p>
      <button type="button" class="secondary" @click="load()">
        {{ t('common.retry') }}
      </button>
    </div>

    <article v-else-if="job" class="card" :class="`card--${job.category}`">
      <div class="card__head">
        <strong data-testid="job-no">{{ job.jobNo }}</strong>
        <span class="badge">{{ t(`jobs.category.${job.category}`) }}</span>
      </div>

      <div class="status-row">
        <span class="status-label">{{ t('jobs.detail.status') }}</span>
        <span
          class="status-value"
          :class="`status-value--${job.status.toLowerCase()}`"
          data-testid="job-status"
        >
          {{ t(`jobs.status.${job.status}`) }}
        </span>
      </div>

      <dl class="fields">
        <div>
          <dt>{{ t('jobs.detail.shop') }}</dt>
          <dd data-testid="job-shop">{{ job.shop.name }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.address') }}</dt>
          <dd>{{ job.shop.address ?? t('jobs.detail.notSet') }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.contact') }}</dt>
          <dd>
            {{ job.shop.contact ?? t('jobs.detail.notSet') }}
            <template v-if="job.shop.tel">/ {{ job.shop.tel }}</template>
          </dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.assignee') }}</dt>
          <dd>{{ job.assignee.name }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.problem') }}</dt>
          <dd data-testid="job-problem">{{ job.problem }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.expectedArriveAt') }}</dt>
          <dd>{{ formatDateTime(job.expectedArriveAt) }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.maintenanceType') }}</dt>
          <dd>{{ job.maintenanceType ?? t('jobs.detail.notSet') }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.maintenanceNote') }}</dt>
          <dd>{{ job.maintenanceNote ?? t('jobs.detail.notSet') }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.maintenanceAt') }}</dt>
          <dd>{{ formatDateTime(job.maintenanceAt) }}</dd>
        </div>
        <div>
          <dt>{{ t('jobs.detail.createdAt') }}</dt>
          <dd>{{ formatDateTime(job.createdAt) }}</dd>
        </div>
      </dl>

      <p v-if="errorCode !== null" class="error" data-testid="action-error">
        {{ t('common.error') }}
      </p>
    </article>

    <div
      v-if="pendingStatus !== null"
      class="confirm"
      role="dialog"
      aria-modal="true"
      data-testid="confirm-dialog"
      @keydown.esc="closeConfirm"
    >
      <div class="confirm__panel">
        <p class="confirm__text" data-testid="confirm-text">{{ confirmText }}</p>

        <div class="confirm__actions">
          <button
            ref="confirmCancelButton"
            type="button"
            class="secondary"
            data-testid="confirm-cancel"
            @click="closeConfirm"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            class="primary"
            data-testid="confirm-ok"
            :disabled="changing"
            @click="confirmStatus"
          >
            {{ changing ? t('jobs.actions.changing') : t('common.confirm') }}
          </button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.job-detail {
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

.toolbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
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

.menu {
  position: relative;
}

.menu__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  list-style: none;
  font-size: 18px;
  line-height: 1;
}

.menu__trigger::-webkit-details-marker {
  display: none;
}

.menu__list {
  position: absolute;
  right: 0;
  z-index: 20;
  min-width: 160px;
  margin: 6px 0 0;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  box-shadow: 0 8px 24px rgb(15 53 87 / 14%);
  list-style: none;
}

.menu__list button {
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.menu__list button:hover {
  background: var(--color-bg);
}

.menu__danger {
  color: var(--color-danger);
}

.state {
  padding: 32px 0;
  color: var(--color-text-muted);
  text-align: center;
}

.card {
  width: 100%;
  max-width: 1100px;
  padding: 20px;
  border: 1px solid var(--color-border);
  border-left-width: 4px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgb(15 53 87 / 8%);
  font-size: 12px;
}

.status-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.status-label {
  color: var(--color-text-muted);
  font-size: 12px;
}

.status-value {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.status-value--open {
  background: #e8f0f8;
  color: #0d63a5;
}

.status-value--completed {
  background: #e7f4e8;
  color: #2e7d32;
}

.status-value--cancelled {
  background: #f0f0f0;
  color: #616161;
}

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px 24px;
  margin: 0;
}

.fields dt {
  margin-bottom: 2px;
  color: var(--color-text-muted);
  font-size: 12px;
}

.fields dd {
  margin: 0;
  font-size: 14px;
}

.error {
  margin: 16px 0 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: #fdecec;
  color: #b3261e;
  font-size: 13px;
}

.confirm {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgb(15 53 87 / 35%);
}

.confirm__panel {
  width: 100%;
  max-width: 380px;
  padding: 20px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: 0 12px 40px rgb(15 53 87 / 24%);
}

.confirm__text {
  margin-bottom: 20px;
  font-size: 15px;
}

.confirm__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.primary {
  padding: 8px 16px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-primary-strong);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.primary:disabled,
.secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.card--urgent {
  border-color: #d32f2f;
}

.card--booked_today {
  border-color: #2e7d32;
}

.card--no_ma {
  border-color: #1565c0;
}

.card--booked_future {
  border-color: #f9a825;
}
</style>
