<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import ErrorAlert from '@/components/ErrorAlert.vue'
import { staffLabel } from '@/utils/staff'
import { ACTION_TYPES, JOB_TYPES } from '@/types/job'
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
  clientCode: '',
  jobType: 'SC',
  actionType: 'ON',
  assigneeId: '',
  urgent: false,
  problem: '',
  contact: '',
  tel: '',
  expectedArriveAt: null as string | null,
})

const rules = computed<FormRules<typeof form>>(() => ({
  clientCode: [
    { required: true, message: t('validation.required'), trigger: 'change' },
  ],
  problem: [
    { required: true, message: t('validation.required'), trigger: 'blur' },
  ],
}))

const staffOptions = computed(() =>
  staff.value.map((member) => ({
    value: member.staffId,
    label: `${member.staffId} · ${staffLabel(member)}`,
  })),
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

const canSubmit = computed(
  () => form.clientCode !== '' && form.problem.trim() !== '',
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
      clientCode: form.clientCode,
      jobType: form.jobType,
      actionType: form.actionType,
      assigneeId: form.assigneeId || undefined,
      urgent: form.urgent,
      problem: form.problem.trim(),
      contact: form.contact.trim() || undefined,
      tel: form.tel.trim() || undefined,
      expectedArriveAt: form.expectedArriveAt
        ? new Date(form.expectedArriveAt).toISOString()
        : undefined,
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
      <el-button tag="router-link" :to="{ name: 'job-list' }">
        {{ t('common.cancel') }}
      </el-button>
    </header>

    <p class="notice" data-testid="web-only-notice">
      {{ t('jobs.form.webOnlyNotice') }}
    </p>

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
      <el-form-item :label="t('jobs.form.shop')" prop="clientCode">
        <el-select
          v-model="form.clientCode"
          class="control"
          filterable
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

      <el-form-item :label="t('jobs.form.jobType')" prop="jobType">
        <el-select
          v-model="form.jobType"
          class="control"
          data-testid="job-type-select"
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
          data-testid="action-type-select"
        >
          <el-option
            v-for="option in actionTypeOptions"
            :key="option.value"
            :value="option.value"
            :label="option.label"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="t('jobs.form.assignee')" prop="assigneeId">
        <el-select
          v-model="form.assigneeId"
          class="control"
          filterable
          clearable
          :placeholder="t('jobs.form.assigneeSelf')"
          data-testid="staff-select"
        >
          <el-option
            v-for="option in staffOptions"
            :key="option.value"
            :value="option.value"
            :label="option.label"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="t('jobs.form.urgent')" prop="urgent">
        <el-switch v-model="form.urgent" data-testid="urgent-switch" />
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

      <el-form-item :label="t('jobs.form.contact')" prop="contact">
        <el-input
          v-model="form.contact"
          :maxlength="200"
          :placeholder="t('jobs.form.contactPlaceholder')"
          data-testid="contact-input"
        />
      </el-form-item>

      <el-form-item :label="t('jobs.form.tel')" prop="tel">
        <el-input
          v-model="form.tel"
          :maxlength="20"
          :placeholder="t('jobs.form.telPlaceholder')"
          data-testid="tel-input"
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
          :placeholder="t('jobs.form.problemPlaceholder')"
          data-testid="problem-input"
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
  margin-bottom: 12px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.notice {
  width: 100%;
  max-width: 1100px;
  margin: 0 0 16px;
  padding: 10px 12px;
  border: 1px solid #f0d9a8;
  border-radius: var(--radius-card);
  background: #fdf6e3;
  color: #7a5a12;
  font-size: 13px;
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
