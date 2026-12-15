<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { shopsApi } from '@/api/shops'
import { staffApi } from '@/api/staff'
import { useJobStore } from '@/stores/jobs'
import { errorMessageKey } from '@/utils/error-message'
import { JobPriority } from '@/types/job'
import type { ShopSummary, StaffSummary } from '@/types/job'

const { t } = useI18n()
const router = useRouter()
const store = useJobStore()

const shops = ref<ShopSummary[]>([])
const staff = ref<StaffSummary[]>([])
const submitting = ref(false)
const errorCode = ref<number | null>(null)

const form = reactive({
  shopCode: '',
  assigneeId: '',
  problem: '',
  expectedArriveAt: '',
  maintenanceType: '',
  maintenanceNote: '',
  priority: JobPriority.Normal as JobPriority,
})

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
  if (!canSubmit.value || submitting.value) {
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

    <p v-if="errorCode !== null" class="error" data-testid="form-error">
      {{ t(errorMessageKey(errorCode)) }}
    </p>

    <form class="form" novalidate @submit.prevent="submit">
      <label class="field">
        <span>{{ t('jobs.form.shop') }}</span>
        <select v-model="form.shopCode" data-testid="shop-select" required>
          <option value="" disabled>
            {{ t('jobs.form.shopPlaceholder') }}
          </option>
          <option
            v-for="shop in shops"
            :key="shop.clientCode"
            :value="shop.clientCode"
          >
            {{ shop.clientCode }} · {{ shop.name }}
          </option>
        </select>
      </label>

      <label class="field">
        <span>{{ t('jobs.form.assignee') }}</span>
        <select v-model="form.assigneeId" data-testid="staff-select" required>
          <option value="" disabled>
            {{ t('jobs.form.assigneePlaceholder') }}
          </option>
          <option
            v-for="member in staff"
            :key="member.staffId"
            :value="member.staffId"
          >
            {{ member.staffId }} · {{ member.name }}
          </option>
        </select>
      </label>

      <label class="field field--wide">
        <span>{{ t('jobs.form.problem') }}</span>
        <textarea
          v-model="form.problem"
          data-testid="problem-input"
          rows="3"
          maxlength="1000"
          :placeholder="t('jobs.form.problemPlaceholder')"
          required
        />
      </label>

      <label class="field">
        <span>{{ t('jobs.form.expectedArriveAt') }}</span>
        <input
          v-model="form.expectedArriveAt"
          type="datetime-local"
          data-testid="arrival-input"
        />
      </label>

      <label class="field">
        <span>{{ t('jobs.form.priority') }}</span>
        <select v-model="form.priority" data-testid="priority-select">
          <option :value="JobPriority.Normal">
            {{ t('jobs.form.priorityNormal') }}
          </option>
          <option :value="JobPriority.Urgent">
            {{ t('jobs.form.priorityUrgent') }}
          </option>
        </select>
      </label>

      <label class="field">
        <span>{{ t('jobs.form.maintenanceType') }}</span>
        <input
          v-model="form.maintenanceType"
          type="text"
          maxlength="64"
          :placeholder="t('jobs.form.maintenanceTypePlaceholder')"
        />
      </label>

      <label class="field field--wide">
        <span>{{ t('jobs.form.maintenanceNote') }}</span>
        <textarea
          v-model="form.maintenanceNote"
          rows="2"
          maxlength="2000"
          :placeholder="t('jobs.form.maintenanceNotePlaceholder')"
        />
      </label>

      <div class="actions">
        <button
          type="submit"
          class="primary"
          data-testid="submit-job"
          :disabled="!canSubmit || submitting"
        >
          {{ submitting ? t('common.submitting') : t('jobs.form.submit') }}
        </button>
      </div>
    </form>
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

.error {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: var(--radius-sm, 8px);
  background: #fdecec;
  color: #b3261e;
  font-size: 13px;
}

.form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  width: 100%;
  max-width: 1100px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.field--wide {
  grid-column: 1 / -1;
}

.field select,
.field input,
.field textarea {
  padding: 8px 10px;
  border: 1px solid var(--color-border, #d1d5db);
  border-radius: var(--radius-sm, 8px);
  font: inherit;
  background: #fff;
}

.actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
}

.primary {
  padding: 10px 20px;
  border: 0;
  border-radius: var(--radius-sm, 8px);
  background: var(--color-primary, #0d63a5);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.primary:disabled {
  background: #b6c4d3;
  cursor: not-allowed;
}
</style>
