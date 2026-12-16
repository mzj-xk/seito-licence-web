<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import ErrorAlert from '@/components/ErrorAlert.vue'
import { JobPriority } from '@/types/job'
import type { StaffSummary } from '@/types/job'
import type { ShopSummary } from '@/types/shop'

const { t } = useI18n()
const router = useRouter()
const store = useJobStore()

const formRef = ref<FormInstance>()
const shops = ref<ShopSummary[]>([])
const staff = ref<StaffSummary[]>([])
const submitting = ref(false)
const errorCode = ref<number | null>(null)

const form = reactive({
  shopCode: '',
  assigneeId: '',
  problem: '',
  expectedArriveAt: null as string | null,
  maintenanceType: '',
  maintenanceNote: '',
  priority: JobPriority.Normal as JobPriority,
})

const rules = computed<FormRules<typeof form>>(() => ({
  shopCode: [
    { required: true, message: t('validation.required'), trigger: 'change' },
  ],
  assigneeId: [
    { required: true, message: t('validation.required'), trigger: 'change' },
  ],
  problem: [
    { required: true, message: t('validation.required'), trigger: 'blur' },
  ],
}))

const priorityOptions = computed(() => [
  { value: JobPriority.Normal, label: t('jobs.form.priorityNormal') },
  { value: JobPriority.Urgent, label: t('jobs.form.priorityUrgent') },
])

const canSubmit = computed(
  () =>
    form.shopCode !== '' && form.assigneeId !== '' && form.problem.trim() !== '',
)

onMounted(async () => {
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
})

async function submit(): Promise<void> {
  if (submitting.value) {
    return
  }

  const valid = await formRef.value?.validate().catch(() => false)

  if (!valid) {
    return
  }

  submitting.value = true
  errorCode.value = null

  try {
    const job = await store.create({
      shopCode: form.shopCode,
      assigneeId: form.assigneeId,
      problem: form.problem.trim(),
      expectedArriveAt: form.expectedArriveAt
        ? new Date(form.expectedArriveAt).toISOString()
        : undefined,
      maintenanceType: form.maintenanceType.trim() || undefined,
      maintenanceNote: form.maintenanceNote.trim() || undefined,
      priority: form.priority,
    })

    ElMessage.success(t('common.saved'))
    await router.push({ name: 'job-detail', params: { jobId: job.jobId } })
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="job-form">
    <header class="toolbar">
      <h1>{{ t('jobs.form.title') }}</h1>
      <RouterLink class="secondary" :to="{ name: 'job-list' }">
        {{ t('common.cancel') }}
      </RouterLink>
    </header>

    <ErrorAlert :code="errorCode" test-id="form-error" />

    <el-form
      ref="formRef"
      class="form"
      :model="form"
      :rules="rules"
      label-position="top"
      novalidate
      @submit.prevent="submit"
    >
      <el-form-item :label="t('jobs.form.shop')" prop="shopCode">
        <el-select
          v-model="form.shopCode"
          class="control"
          :placeholder="t('jobs.form.shopPlaceholder')"
          data-testid="shop-select"
        >
          <el-option
            v-for="shop in shops"
            :key="shop.shopCode"
            :value="shop.shopCode"
            :label="`${shop.shopCode} · ${shop.name}（${shop.clientName}）`"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="t('jobs.form.assignee')" prop="assigneeId">
        <el-select
          v-model="form.assigneeId"
          class="control"
          :placeholder="t('jobs.form.assigneePlaceholder')"
          data-testid="staff-select"
        >
          <el-option
            v-for="member in staff"
            :key="member.staffId"
            :value="member.staffId"
            :label="`${member.staffId} · ${member.name}`"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="t('jobs.form.priority')" prop="priority">
        <el-select
          v-model="form.priority"
          class="control"
          data-testid="priority-select"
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
        data-testid="arrival-input"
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
          :placeholder="t('jobs.form.problemPlaceholder')"
          data-testid="problem-input"
        />
      </el-form-item>

      <el-form-item :label="t('jobs.form.maintenanceType')" prop="maintenanceType">
        <el-input
          v-model="form.maintenanceType"
          :maxlength="64"
          :placeholder="t('jobs.form.maintenanceTypePlaceholder')"
          data-testid="maintenance-type-input"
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
          :placeholder="t('jobs.form.maintenanceNotePlaceholder')"
          data-testid="maintenance-note-input"
        />
      </el-form-item>

      <div class="actions">
        <el-button
          native-type="submit"
          type="primary"
          data-testid="submit-job"
          :disabled="!canSubmit || submitting"
          :loading="submitting"
        >
          {{ submitting ? t('common.submitting') : t('jobs.form.submit') }}
        </el-button>
      </div>
    </el-form>
  </main>
</template>

<style scoped>
.job-form {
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

.secondary {
  padding: 6px 12px;
  border: 1px solid var(--color-border, #d1d5db);
  border-radius: var(--radius-sm, 8px);
  color: inherit;
  font-size: 13px;
  text-decoration: none;
}

.form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  /* 行距留出 el-form-item 行内错误提示的位置 */
  gap: 26px 16px;
  width: 100%;
  max-width: 1100px;
}

/* 栅格已用 gap 控制间距，去掉 el-form-item 自带的下外边距 */
.form .el-form-item {
  margin-bottom: 0;
}

.field--wide {
  grid-column: 1 / -1;
}

/* 覆盖 el-date-picker 默认的 220px 定宽 */
.form .control {
  width: 100%;
}

.actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
}
</style>
