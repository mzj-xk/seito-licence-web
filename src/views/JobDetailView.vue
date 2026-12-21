<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { MoreFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { errorCodeOf } from '@/api/http'
import { jobsApi } from '@/api/jobs'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import { staffLabel } from '@/utils/staff'
import { JobStatus } from '@/types/job'
import type { JobDetail, StaffSummary } from '@/types/job'

const { t, d } = useI18n()
const route = useRoute()
const store = useJobStore()

const job = ref<JobDetail | null>(null)
const loading = ref(false)
const changing = ref(false)
const errorCode = ref<number | null>(null)

const pendingStatus = ref<JobStatus | null>(null)
const reassignOpen = ref(false)
const reassignTarget = ref('')
const reassigning = ref(false)
const staff = ref<StaffSummary[]>([])

const staffOptions = computed(() =>
  staff.value.map((member) => ({
    value: member.staffId,
    label: `${member.staffId} · ${staffLabel(member)}`,
  })),
)

const assigneeLabel = computed(() =>
  job.value ? staffLabel(job.value.assignee) : '',
)

/** 改派时排除当前负责人 */
const reassignOptions = computed(() =>
  staffOptions.value.filter(
    (option) => option.value !== job.value?.assignee.staffId,
  ),
)

async function loadStaff(): Promise<void> {
  if (staff.value.length > 0) {
    return
  }

  try {
    staff.value = await staffApi.list()
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  }
}

async function openReassign(): Promise<void> {
  reassignTarget.value = ''
  reassignOpen.value = true
  await loadStaff()
}

function cancelReassign(): void {
  reassignOpen.value = false
}

async function confirmReassign(): Promise<void> {
  const current = job.value
  const target = reassignTarget.value

  if (!current || target === '' || reassigning.value) {
    return
  }

  reassigning.value = true
  errorCode.value = null

  try {
    job.value = await store.reassign(current.jobNo, target)
    reassignOpen.value = false
    ElMessage.success(t('common.updated'))
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    reassigning.value = false
  }
}

const confirmText = computed(() => {
  switch (pendingStatus.value) {
    case JobStatus.Finished:
      return t('jobs.actions.confirmFinish')
    case JobStatus.Closed:
      return t('jobs.actions.confirmClose')
    case JobStatus.Open:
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

function askStatus(status: JobStatus): void {
  pendingStatus.value = status
}

function onCommand(command: string | number | object): void {
  if (
    command === JobStatus.Open ||
    command === JobStatus.Closed ||
    command === JobStatus.Finished
  ) {
    askStatus(command)
  }
}

function closeConfirm(): void {
  pendingStatus.value = null
}

async function confirmStatus(): Promise<void> {
  const status = pendingStatus.value

  if (!status || !job.value) {
    return
  }

  pendingStatus.value = null
  changing.value = true
  errorCode.value = null

  try {
    job.value = await store.changeStatus(job.value.jobNo, status)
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
        <el-button tag="router-link" :to="{ name: 'job-list' }">
          {{ t('jobs.detail.backToList') }}
        </el-button>

        <el-button
          v-if="job"
          data-testid="reassign-job"
          @click="openReassign"
        >
          {{ t('jobs.detail.reassign') }}
        </el-button>

        <el-dropdown
          v-if="job"
          trigger="click"
          :teleported="false"
          @command="onCommand"
        >
          <el-button
            :aria-label="t('jobs.actions.more')"
            data-testid="job-actions-trigger"
          >
            <el-icon><MoreFilled /></el-icon>
          </el-button>

          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-if="job.status !== 'FINISHED'"
                command="FINISHED"
                data-testid="finish-job"
              >
                {{ t('jobs.actions.finish') }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="job.status !== 'CLOSED'"
                class="danger"
                command="CLOSED"
                divided
                data-testid="close-job"
              >
                {{ t('jobs.actions.close') }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="job.status !== 'OPEN'"
                command="OPEN"
                data-testid="reopen-job"
              >
                {{ t('jobs.actions.reopen') }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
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
          <el-tag type="info" effect="light" size="small" round>
            {{ t(`jobs.category.${job.category}`) }}
          </el-tag>
        </div>

        <div class="status-row">
          <span class="status-label">{{ t('jobs.detail.status') }}</span>
          <el-tag
            :type="
              job.status === 'FINISHED'
                ? 'success'
                : job.status === 'CLOSED'
                  ? 'info'
                  : 'primary'
            "
            effect="light"
            round
            data-testid="job-status"
          >
            {{ t(`jobs.status.${job.status}`) }}
          </el-tag>
        </div>

        <el-descriptions :column="2" border class="fields">
          <el-descriptions-item :label="t('jobs.detail.shop')">
            <span data-testid="job-shop">{{ job.shop.name }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.client')">
            {{ job.client.name }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.address')">
            {{ job.shop.address ?? t('jobs.detail.notSet') }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.contact')">
            {{ job.shop.contact ?? t('jobs.detail.notSet') }}
            <template v-if="job.shop.tel">/ {{ job.shop.tel }}</template>
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.assignee')">
            <span data-testid="job-assignee">{{ assigneeLabel }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.jobType')">
            {{ job.jobType ?? t('jobs.detail.notSet') }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.problem')" :span="2">
            <span data-testid="job-problem">{{ job.problem }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.expectedArriveAt')">
            {{ formatDateTime(job.expectedArriveAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.createdAt')">
            {{ formatDateTime(job.createdAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.createdBy')">
            {{ job.createdByName ?? job.createdById ?? t('jobs.detail.notSet') }}
          </el-descriptions-item>
        </el-descriptions>

        <ErrorAlert :code="errorCode" test-id="action-error" />
      </article>
    </PageState>

    <ConfirmDialog
      :open="pendingStatus !== null"
      :message="confirmText"
      :confirm-label="t('common.confirm')"
      :cancel-label="t('common.cancel')"
      :busy="changing"
      @confirm="confirmStatus"
      @cancel="closeConfirm"
    />

    <el-dialog
      v-model="reassignOpen"
      :title="t('jobs.detail.reassignTitle')"
      width="420px"
      :close-on-click-modal="false"
    >
      <div data-testid="reassign-dialog">
        <p class="reassign__current">
          {{ t('jobs.detail.reassignCurrent', { assignee: assigneeLabel }) }}
        </p>
        <el-select
          v-model="reassignTarget"
          class="control"
          filterable
          :placeholder="t('jobs.detail.reassignTarget')"
          data-testid="reassign-select"
        >
          <el-option
            v-for="option in reassignOptions"
            :key="option.value"
            :value="option.value"
            :label="option.label"
          />
        </el-select>
      </div>

      <template #footer>
        <el-button data-testid="reassign-cancel" @click="cancelReassign">
          {{ t('common.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :disabled="reassignTarget === ''"
          :loading="reassigning"
          data-testid="reassign-confirm"
          @click="confirmReassign"
        >
          {{ t('jobs.detail.reassignConfirm') }}
        </el-button>
      </template>
    </el-dialog>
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

/* 下拉里的「關閉工單」用危险色，其余沿用 Element Plus 菜单样式 */
.toolbar :deep(.el-dropdown-menu__item.danger) {
  color: var(--color-danger);
}

.reassign__current {
  margin: 0 0 12px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.control {
  width: 100%;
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

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px 24px;
  margin: 0;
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
</style>
