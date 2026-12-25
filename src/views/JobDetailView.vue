<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { MoreFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { errorCodeOf } from '@/api/http'
import { jobsApi } from '@/api/jobs'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import { staffLabel } from '@/utils/staff'
import { formatAddress } from '@/utils/address'
import { ACTION_TYPES, JobStatus, JOB_TYPES } from '@/types/job'
import type { HardwareItem } from '@/types/hardware'
import type { JobDetail, StaffSummary } from '@/types/job'
import type { ServiceRecordType, ShopRecordSummary } from '@/types/record'
import type { ShopSummary } from '@/types/shop'

const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useJobStore()

const job = ref<JobDetail | null>(null)
const loading = ref(false)
const changing = ref(false)
const errorCode = ref<number | null>(null)

const pendingStatus = ref<JobStatus | null>(null)
const editing = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const shops = ref<ShopSummary[]>([])
const form = reactive({
  clientCode: '',
  jobType: 'SC',
  actionType: 'ON',
  contact: '',
  tel: '',
  urgent: false,
  problem: '',
  expectedArriveAt: null as string | null,
})
const reassignOpen = ref(false)
const reassignTarget = ref('')
const reassigning = ref(false)
const staff = ref<StaffSummary[]>([])

const activeTab = ref('hardware')
const hardware = ref<HardwareItem[]>([])
const hardwareLoading = ref(false)
const records = ref<ShopRecordSummary[]>([])
const recordsLoading = ref(false)
const recordsType = ref<ServiceRecordType>('SR')

const recordTypeOptions = computed(() => [
  { label: t('jobs.records.typeSR'), value: 'SR' },
  { label: t('jobs.records.typeRM'), value: 'RM' },
])

const staffOptions = computed(() =>
  staff.value.map((member) => ({
    value: member.staffId,
    label: `${member.staffId} · ${staffLabel(member)}`,
  })),
)

const assigneeLabel = computed(() =>
  job.value ? staffLabel(job.value.assignee) : '',
)

const jobTypeOptions = computed(() =>
  JOB_TYPES.map((value) => ({
    value,
    label: t(`jobs.jobType.${value}`),
  })),
)

const actionTypeOptions = computed(() =>
  ACTION_TYPES.map((value) => ({
    value,
    label: t(`jobs.actionType.${value}`),
  })),
)

const rules = computed<FormRules<typeof form>>(() => ({
  problem: [
    { required: true, message: t('validation.required'), trigger: 'blur' },
  ],
}))

function toInput(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromInput(value: string | null): string | null {
  return value ? new Date(value).toISOString() : null
}

async function loadShops(): Promise<void> {
  if (shops.value.length > 0) {
    return
  }

  try {
    shops.value = await shopsApi.list()
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  }
}

async function startEdit(): Promise<void> {
  const current = job.value
  if (!current) return

  form.clientCode = current.shop.shopCode || current.client.clientCode
  form.jobType = current.jobType ?? 'SC'
  form.actionType = current.actionType ?? 'ON'
  form.contact = current.shop.contact ?? ''
  form.tel = current.shop.tel ?? ''
  form.urgent = current.priority === 'URGENT'
  form.problem = current.problem ?? ''
  form.expectedArriveAt = toInput(current.expectedArriveAt)
  errorCode.value = null
  editing.value = true

  await loadShops()
}

function cancelEdit(): void {
  editing.value = false
}

async function save(): Promise<void> {
  const current = job.value
  if (!current || saving.value) return

  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  saving.value = true
  errorCode.value = null

  try {
    job.value = await store.update(current.jobNo, {
      clientCode: form.clientCode || undefined,
      jobType: form.jobType,
      actionType: form.actionType,
      contact: form.contact.trim() || null,
      tel: form.tel.trim() || null,
      urgent: form.urgent,
      problem: form.problem.trim(),
      expectedArriveAt: fromInput(form.expectedArriveAt),
    })
    editing.value = false
    ElMessage.success(t('common.updated'))
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    saving.value = false
  }
}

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
    case JobStatus.Following:
      return t('jobs.actions.confirmFollowUp')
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

async function loadHardware(shopCode: string): Promise<void> {
  hardwareLoading.value = true

  try {
    const data = await shopsApi.hardware(shopCode)
    hardware.value = data.hardware
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    hardwareLoading.value = false
  }
}

async function loadRecords(shopCode: string, type = recordsType.value): Promise<void> {
  recordsLoading.value = true
  recordsType.value = type

  try {
    records.value = await shopsApi.records(shopCode, type, 10)
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    recordsLoading.value = false
  }
}

function changeRecordsType(value: string | number | boolean): void {
  const shopCode = job.value?.shop.shopCode
  if (!shopCode) return
  void loadRecords(shopCode, value as ServiceRecordType)
}

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    job.value = await jobsApi.get(String(route.params.jobId))

    const shopCode = job.value.shop.shopCode
    if (shopCode) {
      await Promise.all([loadHardware(shopCode), loadRecords(shopCode)])
    }
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

function warrantyLabel(scope: HardwareItem['warrantyScope']): string {
  return t(`hardware.warranty.${scope}`)
}

function openHardware(sn: string): void {
  void router.push({ name: 'hardware-detail', params: { sn } })
}

function openRecord(srNo: string): void {
  void router.push({ name: 'record-detail', params: { srNo } })
}

function askStatus(status: JobStatus): void {
  pendingStatus.value = status
}

function onCommand(command: string | number | object): void {
  if (
    command === JobStatus.Open ||
    command === JobStatus.Closed ||
    command === JobStatus.Following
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
          v-if="job && !editing"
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
                v-if="job.status !== 'FOLLOWING'"
                command="FOLLOWING"
                data-testid="follow-up-job"
              >
                {{ t('jobs.actions.followUp') }}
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
              job.status === 'CLOSED'
                ? 'info'
                : job.status === 'FOLLOWING'
                  ? 'warning'
                  : 'primary'
            "
            effect="light"
            round
            data-testid="job-status"
          >
            {{ t(`jobs.status.${job.status}`) }}
          </el-tag>
        </div>

        <div class="status-row">
          <span class="status-label">{{ t('jobs.detail.myStatus') }}</span>
          <el-tag type="info" effect="light" round data-testid="job-my-status">
            {{ t(`jobs.staffStatus.${job.myStatus}`) }}
          </el-tag>
        </div>

        <el-descriptions v-if="!editing" :column="2" border class="fields">
          <el-descriptions-item :label="t('jobs.detail.shop')">
            <span data-testid="job-shop">{{ job.shop.name }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.client')">
            {{ job.client.name }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.address')">
            {{ formatAddress(job.shop) || t('jobs.detail.notSet') }}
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
          <el-descriptions-item :label="t('jobs.detail.actionType')">
            {{ job.actionType ?? t('jobs.detail.notSet') }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.problem')" :span="2">
            <span data-testid="job-problem">{{ job.problem }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.expectedArriveAt')">
            {{ formatDateTime(job.expectedArriveAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.departedAt')">
            {{ formatDateTime(job.departedAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.arrivedAt')">
            {{ formatDateTime(job.arrivedAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.createdAt')">
            {{ formatDateTime(job.createdAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('jobs.detail.createdBy')">
            {{ job.createdByName ?? job.createdById ?? t('jobs.detail.notSet') }}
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
          <el-form-item :label="t('jobs.form.shop')" prop="clientCode">
            <el-select
              v-model="form.clientCode"
              class="control"
              filterable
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

          <el-form-item :label="t('jobs.form.jobType')" prop="jobType">
            <el-select
              v-model="form.jobType"
              class="control"
              data-testid="edit-job-type"
            >
              <el-option
                v-for="option in jobTypeOptions"
                :key="option.value"
                :value="option.value"
                :label="option.label"
              />
            </el-select>
          </el-form-item>

          <el-form-item :label="t('jobs.form.actionType')" prop="actionType">
            <el-select
              v-model="form.actionType"
              class="control"
              data-testid="edit-action-type"
            >
              <el-option
                v-for="option in actionTypeOptions"
                :key="option.value"
                :value="option.value"
                :label="option.label"
              />
            </el-select>
          </el-form-item>

          <el-form-item :label="t('jobs.form.contact')" prop="contact">
            <el-input
              v-model="form.contact"
              :maxlength="200"
              data-testid="edit-contact"
            />
          </el-form-item>

          <el-form-item :label="t('jobs.form.tel')" prop="tel">
            <el-input v-model="form.tel" :maxlength="20" data-testid="edit-tel" />
          </el-form-item>

          <el-form-item :label="t('jobs.form.urgent')" prop="urgent">
            <el-switch v-model="form.urgent" data-testid="edit-urgent" />
          </el-form-item>

          <el-form-item
            :label="t('jobs.form.expectedArriveAt')"
            prop="expectedArriveAt"
          >
            <el-date-picker
              v-model="form.expectedArriveAt"
              class="control"
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm"
              format="YYYY-MM-DD HH:mm"
              :placeholder="t('jobs.form.expectedArriveAtPlaceholder')"
              data-testid="edit-arrival"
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
              :maxlength="2000"
              show-word-limit
              data-testid="edit-problem"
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

      <el-tabs
        v-if="job"
        v-model="activeTab"
        class="sections"
        data-testid="job-sections"
      >
        <el-tab-pane :label="t('jobs.detail.tabHardware')" name="hardware">
          <el-empty
            v-if="!job.shop.shopCode"
            :description="t('jobs.detail.noShop')"
            :image-size="80"
            data-testid="hardware-no-shop"
          />
          <p v-else-if="hardwareLoading" class="section-loading">
            {{ t('common.loading') }}
          </p>
          <el-empty
            v-else-if="hardware.length === 0"
            :description="t('jobs.hardware.empty')"
            :image-size="80"
            data-testid="hardware-empty"
          />
          <ul v-else class="hw-list">
            <li
              v-for="item in hardware"
              :key="item.id"
              class="hw-card"
              :data-testid="`hw-${item.sn}`"
              @click="openHardware(item.sn)"
            >
              <div class="hw-card__head">
                <span class="hw-card__type">
                  {{ item.equipmentType?.nameZh ?? item.model.code }}
                </span>
                <el-tag size="small" effect="light" round>
                  {{ warrantyLabel(item.warrantyScope) }}
                </el-tag>
              </div>
              <p class="hw-card__model">
                {{ item.model.nameEn ?? item.model.nameZh }}
              </p>
              <p class="hw-card__sn">
                {{ t('hardware.card.sn') }}: {{ item.sn }}
              </p>
            </li>
          </ul>
        </el-tab-pane>

        <el-tab-pane :label="t('jobs.detail.tabRecords')" name="records">
          <div class="records__filter">
            <el-segmented
              :model-value="recordsType"
              :options="recordTypeOptions"
              data-testid="records-type"
              @update:model-value="changeRecordsType"
            />
          </div>

          <p v-if="recordsLoading" class="section-loading">
            {{ t('common.loading') }}
          </p>
          <el-empty
            v-else-if="records.length === 0"
            :description="t('jobs.records.empty')"
            :image-size="80"
            data-testid="records-empty"
          />
          <el-table
            v-else
            :data="records"
            row-key="srNo"
            stripe
            data-testid="records-table"
            @row-click="(row: ShopRecordSummary) => openRecord(row.srNo)"
          >
            <el-table-column :label="t('jobs.records.colDate')" width="160">
              <template #default="{ row }">
                {{ row.repairedAt ? d(new Date(row.repairedAt), 'short') : '—' }}
              </template>
            </el-table-column>
            <el-table-column
              :label="t('jobs.records.colSrNo')"
              prop="srNo"
              width="120"
            />
            <el-table-column
              :label="t('jobs.records.colJobNo')"
              prop="jobNo"
              width="120"
            />
            <el-table-column :label="t('jobs.records.colDevices')" width="90">
              <template #default="{ row }">{{ row.deviceCount }}</template>
            </el-table-column>
            <el-table-column
              :label="t('jobs.records.colProblem')"
              prop="problem"
              min-width="200"
              show-overflow-tooltip
            />
          </el-table>
        </el-tab-pane>
      </el-tabs>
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

.form {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 26px 16px;
}

.form .el-form-item {
  margin-bottom: 0;
}

.form .control {
  width: 100%;
}

.field--wide,
.form .actions {
  grid-column: 1 / -1;
}

.form .actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.sections {
  width: 100%;
  max-width: 1100px;
  margin-top: 16px;
}

.section-loading {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.hw-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.hw-card {
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  cursor: pointer;
  transition:
    box-shadow 0.15s ease,
    transform 0.15s ease;
}

.hw-card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-1px);
}

.hw-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.hw-card__type {
  font-weight: 600;
}

.hw-card__model {
  margin: 6px 0 0;
  color: #374151;
  font-size: 13px;
}

.hw-card__sn {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 12px;
}

.records__filter {
  margin-bottom: 12px;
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

.card--booked_future {
  border-color: var(--job-booked-future-border);
  background: var(--job-booked-future-bg);
}

.card--normal {
  border-color: var(--job-normal-border);
  background: var(--job-normal-bg);
}
</style>
