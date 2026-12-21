<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import ErrorAlert from '@/components/ErrorAlert.vue'
import PageState from '@/components/PageState.vue'
import { errorCodeOf } from '@/api/http'
import { recordsApi } from '@/api/records'
import type { ServiceRecordDetail } from '@/types/record'

const { t, d } = useI18n()
const route = useRoute()

const record = ref<ServiceRecordDetail | null>(null)
const loading = ref(false)
const errorCode = ref<number | null>(null)

const backTarget = computed(() =>
  record.value?.jobNo
    ? { name: 'job-detail', params: { jobId: record.value.jobNo } }
    : { name: 'job-list' },
)

function formatDateTime(iso: string | null): string {
  return iso ? d(new Date(iso), 'long') : t('jobs.detail.notSet')
}

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    record.value = await recordsApi.get(String(route.params.srNo))
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="record-detail">
    <header class="toolbar">
      <div class="toolbar__title">
        <h1>{{ t('records.title') }}</h1>
        <el-tag type="primary" effect="dark" size="small" round>
          {{ t('records.readOnly') }}
        </el-tag>
      </div>

      <el-button tag="router-link" :to="backTarget" data-testid="record-back">
        {{ t('records.back') }}
      </el-button>
    </header>

    <PageState
      :loading="loading"
      :error-code="record ? null : errorCode"
      :empty="false"
      @retry="load()"
    >
      <article v-if="record" class="card">
        <div class="card__head">
          <strong data-testid="record-no">{{ record.srNo }}</strong>
          <el-tag
            :type="record.type === 'RM' ? 'warning' : 'info'"
            effect="light"
            size="small"
            round
          >
            {{ t(`jobs.records.type${record.type}`) }}
          </el-tag>
        </div>

        <el-descriptions :column="2" border class="fields">
          <el-descriptions-item :label="t('records.fields.shop')">
            <span data-testid="record-shop">{{ record.shopName ?? record.shopCode }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('records.fields.client')">
            {{ record.clientName ?? record.clientCode }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('records.fields.staff')">
            {{ record.staffId ?? t('jobs.detail.notSet') }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('records.fields.repairedAt')">
            {{ formatDateTime(record.repairedAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('records.fields.arrivedAt')">
            {{ formatDateTime(record.arrivedAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('records.fields.departedAt')">
            {{ formatDateTime(record.departedAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('records.fields.remark')" :span="2">
            {{ record.remark ?? t('jobs.detail.notSet') }}
          </el-descriptions-item>
        </el-descriptions>

        <h2 class="section-title">
          {{ t('records.devices', { count: record.devices.length }) }}
        </h2>

        <el-empty
          v-if="record.devices.length === 0"
          :description="t('records.emptyDevices')"
          :image-size="80"
        />

        <el-table
          v-else
          :data="record.devices"
          row-key="sn"
          stripe
          data-testid="record-devices"
        >
          <el-table-column :label="t('records.columns.sn')" width="150">
            <template #default="{ row }">{{ row.sn || '—' }}</template>
          </el-table-column>
          <el-table-column :label="t('records.columns.model')" min-width="180">
            <template #default="{ row }">
              {{ row.modelNameEn ?? row.modelNameZh ?? row.modelCode ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column
            :label="t('records.columns.problem')"
            prop="problem"
            min-width="160"
            show-overflow-tooltip
          />
          <el-table-column
            :label="t('records.columns.problemSet')"
            prop="problemSet"
            min-width="150"
            show-overflow-tooltip
          />
          <el-table-column
            :label="t('records.columns.problemCause')"
            prop="problemCause"
            min-width="150"
            show-overflow-tooltip
          />
          <el-table-column
            :label="t('records.columns.solution')"
            prop="solution"
            min-width="150"
            show-overflow-tooltip
          />
          <el-table-column
            :label="t('records.columns.remark')"
            prop="remark"
            min-width="160"
            show-overflow-tooltip
          />
        </el-table>

        <ErrorAlert :code="errorCode" test-id="record-error" />
      </article>
    </PageState>
  </main>
</template>

<style scoped>
.record-detail {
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

.toolbar__title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.card {
  width: 100%;
  max-width: 1100px;
  padding: 20px;
  border: 1px solid var(--color-border);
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

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px 24px;
  margin: 0;
}

.section-title {
  margin: 24px 0 12px;
  font-size: 15px;
  font-weight: 600;
}
</style>
