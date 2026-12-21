<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { hardwareApi } from '@/api/hardware'
import { errorCodeOf } from '@/api/http'
import PageState from '@/components/PageState.vue'
import type { HardwareDetail } from '@/types/hardware'

const { t, d, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const sn = String(route.params.sn ?? '')
const detail = ref<HardwareDetail | null>(null)
const loading = ref(false)
const errorCode = ref<number | null>(null)

const backTo = computed(() =>
  detail.value?.shop.shopCode
    ? {
        name: 'shop-detail',
        params: { shopCode: detail.value.shop.shopCode },
        query: { tab: 'hardware' },
      }
    : { name: 'job-list' },
)

function openRecord(srNo: string): void {
  void router.push({ name: 'record-detail', params: { srNo } })
}

function dateTimeText(value: string | null): string {
  return value === null ? t('common.notSet') : d(new Date(value), 'long')
}

function text(value: string | null): string {
  return value ?? t('common.notSet')
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(price)
}

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    // 不传 limit：返回该 SN 的全部维修记录
    detail.value = await hardwareApi.detail(sn, {
      limit: 'all',
      includeParts: true,
    })
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <main class="hardware-detail">
    <header class="toolbar">
      <h1>{{ t('hardware.detail.title') }}</h1>
      <el-button tag="router-link" :to="backTo" data-testid="back-shop">
        {{ t('hardware.detail.back') }}
      </el-button>
    </header>

    <PageState
      :loading="loading"
      :error-code="detail ? null : errorCode"
      :empty="false"
      @retry="load()"
    >
      <template v-if="detail">
        <section class="card">
          <div class="card__head">
            <strong class="mono" data-testid="hardware-sn">{{ detail.sn }}</strong>
            <el-tag type="info" effect="light" round>
              {{ detail.model.nameZh }}
            </el-tag>
          </div>

          <el-descriptions :column="2" border class="fields">
            <el-descriptions-item :label="t('hardware.detail.fields.model')">
              {{ detail.model.nameEn ?? detail.model.nameZh }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.type')">
              {{ detail.equipmentType?.nameZh ?? t('common.notSet') }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.status')">
              {{ t(`shops.detail.deviceStatus.${detail.status}`) }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.ownership')">
              {{ t(`hardware.status.${detail.equipmentStatus}`) }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.warranty')">
              {{ t(`hardware.warranty.${detail.warrantyScope}`) }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.location')">
              {{ text(detail.location) }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.shop')">
              {{ detail.shop.name }} ({{ detail.shop.shopCode }})
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.client')">
              {{ detail.client.name }} ({{ detail.client.clientCode }})
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.start')">
              {{ dateTimeText(detail.warrantyStart) }}
            </el-descriptions-item>
            <el-descriptions-item :label="t('hardware.detail.fields.end')">
              {{ dateTimeText(detail.warrantyEnd) }}
            </el-descriptions-item>
          </el-descriptions>
        </section>

        <section class="card">
          <h2 class="card__title">
            {{ t('hardware.detail.records', { count: detail.records.length }) }}
          </h2>

          <el-empty
            v-if="detail.records.length === 0"
            :description="t('hardware.detail.emptyRecords')"
            :image-size="96"
          />
          <el-table
            v-else
            :data="detail.records"
            row-key="srNo"
            stripe
            data-testid="record-table"
            @row-click="(row: { srNo: string }) => openRecord(row.srNo)"
          >
            <el-table-column
              prop="srNo"
              :label="t('hardware.detail.columns.srNo')"
              width="150"
            >
              <template #default="{ row }">
                <span class="mono">{{ row.srNo }}</span>
              </template>
            </el-table-column>
            <el-table-column
              :label="t('hardware.detail.columns.date')"
              width="180"
            >
              <template #default="{ row }">
                {{ dateTimeText(row.repairedAt) }}
              </template>
            </el-table-column>
            <el-table-column
              prop="type"
              :label="t('hardware.detail.columns.type')"
              width="80"
            />
            <el-table-column
              :label="t('hardware.detail.columns.jobNo')"
              width="140"
            >
              <template #default="{ row }">
                {{ text(row.jobNo) }}
              </template>
            </el-table-column>
            <el-table-column :label="t('hardware.detail.columns.problem')">
              <template #default="{ row }">
                {{ text(row.problem) }}
              </template>
            </el-table-column>
            <el-table-column :label="t('hardware.detail.columns.problemSet')">
              <template #default="{ row }">
                {{ text(row.problemSet) }}
              </template>
            </el-table-column>
            <el-table-column :label="t('hardware.detail.columns.problemCause')">
              <template #default="{ row }">
                {{ text(row.problemCause) }}
              </template>
            </el-table-column>
            <el-table-column :label="t('hardware.detail.columns.remark')">
              <template #default="{ row }">
                {{ text(row.remark) }}
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="detail.parts" class="card">
          <h2 class="card__title">
            {{ t('hardware.detail.parts', { count: detail.parts.length }) }}
          </h2>

          <el-empty
            v-if="detail.parts.length === 0"
            :description="t('hardware.detail.emptyParts')"
            :image-size="96"
          />
          <el-table
            v-else
            :data="detail.parts"
            row-key="code"
            stripe
            data-testid="part-table"
          >
            <el-table-column :label="t('parts.list.code')" width="150">
              <template #default="{ row }">
                <span class="mono">{{ row.code }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="t('parts.list.name')" min-width="200">
              <template #default="{ row }">
                <div>{{ row.nameZh }}</div>
                <div v-if="row.nameEn" class="name-en">{{ row.nameEn }}</div>
              </template>
            </el-table-column>
            <el-table-column
              prop="minStock"
              :label="t('parts.list.minStock')"
              width="120"
              align="right"
            />
            <el-table-column
              prop="stock"
              :label="t('parts.list.stock')"
              width="100"
              align="right"
            />
            <el-table-column
              :label="t('parts.list.price')"
              width="130"
              align="right"
            >
              <template #default="{ row }">
                {{ formatPrice(row.price, row.currency) }}
              </template>
            </el-table-column>
            <el-table-column :label="t('parts.list.status')" width="110">
              <template #default="{ row }">
                <el-tag
                  :type="row.status === 'ACTIVE' ? 'success' : 'info'"
                  effect="light"
                  round
                >
                  {{ t(`parts.status.${row.status}`) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </template>
    </PageState>
  </main>
</template>

<style scoped>
.hardware-detail {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.card {
  padding: 16px;
  margin-bottom: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.card__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.card__title {
  margin: 0 0 12px;
  font-size: 16px;
}

.fields {
  margin: 0;
}

.name-en {
  color: var(--color-text-muted);
  font-size: 12px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>
