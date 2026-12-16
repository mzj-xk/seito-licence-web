<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { errorCodeOf } from '@/api/http'
import { jobsApi } from '@/api/jobs'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { JobPriority } from '@/types/job'
import type { JobDetail, JobStatus, StaffSummary } from '@/types/job'
import type { ShopSummary } from '@/types/shop'

const { t, d } = useI18n()
const route = useRoute()
const store = useJobStore()

const job = ref<JobDetail | null>(null)
const loading = ref(false)
const changing = ref(false)
const errorCode = ref<number | null>(null)

const menuRef = ref<HTMLDetailsElement | null>(null)
const pendingStatus = ref<JobStatus | null>(null)

const editing = ref(false)
const saving = ref(false)
const discardOpen = ref(false)
const shops = ref<ShopSummary[]>([])
const staff = ref<StaffSummary[]>([])
const form = reactive({
  shopCode: '',
  assigneeId: '',
  problem: '',
  expectedArriveAt: '',
  maintenanceType: '',
  maintenanceNote: '',
  maintenanceAt: '',
  priority: 'NORMAL' as JobPriority,
})

function toInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

const dirty = computed(() => {
  const j = job.value
  if (!j) return false
  return (
    form.shopCode !== j.shop.shopCode ||
    form.assigneeId !== j.assignee.staffId ||
    form.problem !== j.problem ||
    form.expectedArriveAt !== toInput(j.expectedArriveAt) ||
    form.maintenanceType !== (j.maintenanceType ?? '') ||
    form.maintenanceNote !== (j.maintenanceNote ?? '') ||
    form.maintenanceAt !== toInput(j.maintenanceAt) ||
    form.priority !== (j.priority ?? 'NORMAL')
  )
})

async function startEdit(): Promise<void> {
  const j = job.value
  if (!j) return
  form.shopCode = j.shop.shopCode
  form.assigneeId = j.assignee.staffId
  form.problem = j.problem
  form.expectedArriveAt = toInput(j.expectedArriveAt)
  form.maintenanceType = j.maintenanceType ?? ''
  form.maintenanceNote = j.maintenanceNote ?? ''
  form.maintenanceAt = toInput(j.maintenanceAt)
  form.priority = j.priority ?? 'NORMAL'
  editing.value = true
  errorCode.value = null

  try {
    const [shopList, staffList] = await Promise.all([
      shopsApi.list(),
      staffApi.list(),
    ])
    shops.value = shopList
    staff.value = staffList
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  }
}

function cancelEdit(): void {
  if (dirty.value) {
    discardOpen.value = true
    return
  }
  editing.value = false
}

function confirmDiscard(): void {
  discardOpen.value = false
  editing.value = false
}

async function save(): Promise<void> {
  const j = job.value
  if (!j || saving.value) return

  saving.value = true
  errorCode.value = null

  try {
    job.value = await store.update(j.jobId, {
      shopCode: form.shopCode,
      assigneeId: form.assigneeId,
      problem: form.problem.trim(),
      expectedArriveAt: fromInput(form.expectedArriveAt),
      maintenanceType: form.maintenanceType.trim() || null,
      maintenanceNote: form.maintenanceNote.trim() || null,
      maintenanceAt: fromInput(form.maintenanceAt),
      priority: form.priority,
    })
    editing.value = false
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    saving.value = false
  }
}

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
    ElMessage.success(t('common.updated'))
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

        <button
          v-if="job && !editing"
          type="button"
          class="secondary"
          data-testid="edit-job"
          @click="startEdit"
        >
          {{ t('jobs.detail.edit') }}
        </button>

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

    <PageState
      :loading="loading"
      :error-code="job ? null : errorCode"
      :empty="false"
      @retry="load()"
    >
      <article v-if="job" class="card" :class="`card--${job.category}`">
      <div class="card__head">
        <strong data-testid="job-no">{{ job.jobNo }}</strong>
        <span class="badge">{{ t(`jobs.category.${job.category}`) }}</span>
      </div>

      <div class="status-row">
        <span class="status-label">{{ t('jobs.detail.status') }}</span>
        <el-tag
          :type="
            job.status === 'COMPLETED'
              ? 'success'
              : job.status === 'CANCELLED'
                ? 'danger'
                : 'primary'
          "
          effect="light"
          round
          data-testid="job-status"
        >
          {{ t(`jobs.status.${job.status}`) }}
        </el-tag>
      </div>

      <el-descriptions v-if="!editing" :column="2" border class="fields">
        <el-descriptions-item :label="t('jobs.detail.shop')">
          <span data-testid="job-shop">{{ job.shop.name }}</span>
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.address')">
          {{ job.shop.address ?? t('jobs.detail.notSet') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.contact')">
          {{ job.shop.contact ?? t('jobs.detail.notSet') }}
          <template v-if="job.shop.tel">/ {{ job.shop.tel }}</template>
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.assignee')">
          {{ job.assignee.name }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.problem')" :span="2">
          <span data-testid="job-problem">{{ job.problem }}</span>
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.expectedArriveAt')">
          {{ formatDateTime(job.expectedArriveAt) }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.maintenanceType')">
          {{ job.maintenanceType ?? t('jobs.detail.notSet') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.maintenanceNote')" :span="2">
          {{ job.maintenanceNote ?? t('jobs.detail.notSet') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.maintenanceAt')">
          {{ formatDateTime(job.maintenanceAt) }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('jobs.detail.createdAt')">
          {{ formatDateTime(job.createdAt) }}
        </el-descriptions-item>
      </el-descriptions>

      <form
        v-else
        class="form"
        data-testid="job-edit-form"
        @submit.prevent="save"
      >
        <label class="form__field">
          <span>{{ t('jobs.form.shop') }}</span>
          <select v-model="form.shopCode" data-testid="edit-shop" required>
            <option
              v-for="shop in shops"
              :key="shop.shopCode"
              :value="shop.shopCode"
            >
              {{ shop.shopCode }} · {{ shop.name }}
            </option>
          </select>
        </label>

        <label class="form__field">
          <span>{{ t('jobs.form.assignee') }}</span>
          <select v-model="form.assigneeId" data-testid="edit-assignee" required>
            <option
              v-for="member in staff"
              :key="member.staffId"
              :value="member.staffId"
            >
              {{ member.staffId }} · {{ member.name }}
            </option>
          </select>
        </label>

        <label class="form__field">
          <span>{{ t('jobs.form.priority') }}</span>
          <select v-model="form.priority" data-testid="edit-priority">
            <option :value="JobPriority.Normal">
              {{ t('jobs.form.priorityNormal') }}
            </option>
            <option :value="JobPriority.Urgent">
              {{ t('jobs.form.priorityUrgent') }}
            </option>
          </select>
        </label>

        <label class="form__field">
          <span>{{ t('jobs.form.expectedArriveAt') }}</span>
          <input
            v-model="form.expectedArriveAt"
            type="datetime-local"
            data-testid="edit-arrival"
          />
        </label>

        <label class="form__field">
          <span>{{ t('jobs.form.maintenanceType') }}</span>
          <input
            v-model="form.maintenanceType"
            type="text"
            maxlength="64"
            data-testid="edit-maintenance-type"
          />
        </label>

        <label class="form__field">
          <span>{{ t('jobs.form.maintenanceAt') }}</span>
          <input
            v-model="form.maintenanceAt"
            type="datetime-local"
            data-testid="edit-maintenance-at"
          />
        </label>

        <label class="form__field form__field--wide">
          <span>{{ t('jobs.form.problem') }}</span>
          <textarea
            v-model="form.problem"
            rows="3"
            maxlength="1000"
            data-testid="edit-problem"
            required
          />
        </label>

        <label class="form__field form__field--wide">
          <span>{{ t('jobs.form.maintenanceNote') }}</span>
          <textarea
            v-model="form.maintenanceNote"
            rows="2"
            maxlength="2000"
            data-testid="edit-maintenance-note"
          />
        </label>

        <div class="form__actions">
          <button
            type="button"
            class="secondary"
            data-testid="cancel-edit"
            @click="cancelEdit"
          >
            {{ t('jobs.detail.cancelEdit') }}
          </button>
          <button
            type="submit"
            class="primary"
            data-testid="save-job"
            :disabled="saving"
          >
            {{ saving ? t('jobs.detail.saving') : t('jobs.detail.save') }}
          </button>
        </div>
      </form>

      <ErrorAlert :code="errorCode" test-id="action-error" />
      </article>
    </PageState>

    <ConfirmDialog
      :open="discardOpen"
      :message="t('jobs.detail.discardConfirm')"
      :confirm-label="t('common.confirm')"
      :cancel-label="t('common.cancel')"
      @confirm="confirmDiscard"
      @cancel="discardOpen = false"
    />

    <ConfirmDialog
      :open="pendingStatus !== null"
      :message="confirmText"
      :confirm-label="t('common.confirm')"
      :cancel-label="t('common.cancel')"
      :busy="changing"
      @confirm="confirmStatus"
      @cancel="closeConfirm"
    />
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

.form {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px 16px;
}

.form__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.form__field--wide {
  grid-column: 1 / -1;
}

.form input,
.form select,
.form textarea {
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
}

.form__actions {
  display: flex;
  grid-column: 1 / -1;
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

.primary:disabled {
  opacity: 0.6;
  cursor: default;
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
</style>
