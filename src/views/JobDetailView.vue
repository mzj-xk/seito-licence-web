<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { MoreFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { errorCodeOf } from '@/api/http'
import { jobsApi } from '@/api/jobs'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { staffLabel } from '@/utils/staff'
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

const pendingStatus = ref<JobStatus | null>(null)
const editing = ref(false)
const saving = ref(false)
const reassignOpen = ref(false)
const reassignTarget = ref('')
const reassigning = ref(false)
const discardOpen = ref(false)
const formRef = ref<FormInstance>()
const shops = ref<ShopSummary[]>([])
const staff = ref<StaffSummary[]>([])
const form = reactive({
  shopCode: '',
  assigneeId: '',
  problem: '',
  expectedArriveAt: null as string | null,
  maintenanceType: '',
  maintenanceNote: '',
  maintenanceAt: null as string | null,
  priority: JobPriority.Normal as JobPriority,
})

const rules = computed<FormRules<typeof form>>(() => ({
  problem: [
    { required: true, message: t('validation.required'), trigger: 'blur' },
  ],
}))

const staffOptions = computed(() =>
  staff.value.map((member) => ({
    value: member.staffId,
    label: staffLabel(member),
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

const priorityOptions = computed(() => [
  { value: JobPriority.Normal, label: t('jobs.form.priorityNormal') },
  { value: JobPriority.Urgent, label: t('jobs.form.priorityUrgent') },
])

function toInput(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromInput(value: string | null): string | null {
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

async function openReassign(): Promise<void> {
  reassignTarget.value = ''
  reassignOpen.value = true

  if (staff.value.length > 0) {
    return
  }

  try {
    staff.value = await staffApi.list()
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  }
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
    job.value = await store.update(current.jobId, { assigneeId: target })
    reassignOpen.value = false
    ElMessage.success(t('common.updated'))
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    reassigning.value = false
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

  const valid = await formRef.value?.validate().catch(() => false)

  if (!valid) return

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

function askStatus(status: JobStatus): void {
  pendingStatus.value = status
}

function onCommand(command: string | number | object): void {
  if (command === 'COMPLETED' || command === 'CANCELLED' || command === 'OPEN') {
    askStatus(command)
  }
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
        <el-button tag="router-link" :to="{ name: 'job-list' }">
          {{ t('jobs.detail.backToList') }}
        </el-button>

        <el-button
          v-if="job && !editing"
          data-testid="edit-job"
          @click="startEdit"
        >
          {{ t('jobs.detail.edit') }}
        </el-button>

        <el-button
          v-if="job && !editing"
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
                v-if="job.status === 'OPEN'"
                command="COMPLETED"
                data-testid="complete-job"
              >
                {{ t('jobs.actions.complete') }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="job.status === 'OPEN'"
                class="danger"
                command="CANCELLED"
                divided
                data-testid="cancel-job"
              >
                {{ t('jobs.actions.cancel') }}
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
          <span data-testid="job-assignee">{{ assigneeLabel }}</span>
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

      <el-form
        v-else
        ref="formRef"
        class="form"
        :model="form"
        :rules="rules"
        label-position="top"
        novalidate
        data-testid="job-edit-form"
        @submit.prevent="save"
      >
        <el-form-item :label="t('jobs.form.shop')" prop="shopCode">
          <el-select
            v-model="form.shopCode"
            class="control"
            data-testid="edit-shop"
          >
            <el-option
              v-for="shop in shops"
              :key="shop.shopCode"
              :value="shop.shopCode"
              :label="`${shop.shopCode} · ${shop.name}`"
            />
          </el-select>
        </el-form-item>

        <el-form-item :label="t('jobs.form.assignee')" prop="assigneeId">
          <el-select
            v-model="form.assigneeId"
            class="control"
            data-testid="edit-assignee"
          >
            <el-option
              v-for="option in staffOptions"
              :key="option.value"
              :value="option.value"
              :label="option.label"
            />
          </el-select>
        </el-form-item>

        <el-form-item :label="t('jobs.form.priority')" prop="priority">
          <el-select
            v-model="form.priority"
            class="control"
            data-testid="edit-priority"
          >
            <el-option
              v-for="option in priorityOptions"
              :key="option.value"
              :value="option.value"
              :label="option.label"
            />
          </el-select>
        </el-form-item>

        <el-form-item
          :label="t('jobs.form.expectedArriveAt')"
          prop="expectedArriveAt"
          data-testid="edit-arrival"
        >
          <el-date-picker
            v-model="form.expectedArriveAt"
            class="control"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm"
            format="YYYY-MM-DD HH:mm"
            :placeholder="t('jobs.form.expectedArriveAtPlaceholder')"
          />
        </el-form-item>

        <el-form-item :label="t('jobs.form.maintenanceType')" prop="maintenanceType">
          <el-input
            v-model="form.maintenanceType"
            :maxlength="64"
            data-testid="edit-maintenance-type"
          />
        </el-form-item>

        <el-form-item
          :label="t('jobs.form.maintenanceAt')"
          prop="maintenanceAt"
          data-testid="edit-maintenance-at"
        >
          <el-date-picker
            v-model="form.maintenanceAt"
            class="control"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm"
            format="YYYY-MM-DD HH:mm"
            :placeholder="t('jobs.form.expectedArriveAtPlaceholder')"
          />
        </el-form-item>

        <el-form-item
          class="field--wide"
          :label="t('jobs.form.problem')"
          prop="problem"
        >
          <el-input
            v-model="form.problem"
            type="textarea"
            :rows="3"
            :maxlength="1000"
            show-word-limit
            data-testid="edit-problem"
          />
        </el-form-item>

        <el-form-item
          class="field--wide"
          :label="t('jobs.form.maintenanceNote')"
          prop="maintenanceNote"
        >
          <el-input
            v-model="form.maintenanceNote"
            type="textarea"
            :rows="2"
            :maxlength="2000"
            data-testid="edit-maintenance-note"
          />
        </el-form-item>

        <div class="actions">
          <el-button data-testid="cancel-edit" @click="cancelEdit">
            {{ t('jobs.detail.cancelEdit') }}
          </el-button>
          <el-button
            native-type="submit"
            type="primary"
            data-testid="save-job"
            :loading="saving"
          >
            {{ saving ? t('jobs.detail.saving') : t('jobs.detail.save') }}
          </el-button>
        </div>
      </el-form>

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

.form {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  /* 行距留出 el-form-item 行内错误提示的位置 */
  gap: 26px 16px;
}

/* 栅格已用 gap 控制间距，去掉 el-form-item 自带的下外边距 */
.form .el-form-item {
  margin-bottom: 0;
}

.field--wide {
  grid-column: 1 / -1;
}

.form .control {
  width: 100%;
}

.actions {
  display: flex;
  grid-column: 1 / -1;
  justify-content: flex-end;
  gap: 8px;
}

.reassign__current {
  margin: 0 0 12px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.toolbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 下拉里的「取消工单」用危险色，其余沿用 Element Plus 菜单样式 */
.toolbar :deep(.el-dropdown-menu__item.danger) {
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

.fields dt {
  margin-bottom: 2px;
  color: var(--color-text-muted);
  font-size: 12px;
}

.fields dd {
  margin: 0;
  font-size: 14px;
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
