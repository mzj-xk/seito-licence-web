<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageState from '@/components/PageState.vue'
import { chargeRateApi } from '@/api/charge-rate'
import { errorCodeOf } from '@/api/http'
import type { MessageKey } from '@/i18n/types'
import { CHARGE_CATEGORIES, type ChargeRate } from '@/types/charge-rate'

const { t, locale } = useI18n()

const rates = ref<ChargeRate[]>([])
const loading = ref(false)
const errorCode = ref<number | null>(null)
const region = ref('')
const category = ref('')

const CATEGORY_KEYS: Readonly<Record<string, MessageKey>> = {
  ON_SITE_LABOR: 'chargeRate.category.onSiteLabor',
  REMOTE: 'chargeRate.category.remote',
  LOAN: 'chargeRate.category.loan',
  TRANSPORT: 'chargeRate.category.transport',
  HARDWARE_REPAIR: 'chargeRate.category.hardwareRepair',
  INSPECTION_FEE: 'chargeRate.category.inspectionFee',
  COLLECT_FEE: 'chargeRate.category.collectFee',
  DELIVERY_FEE: 'chargeRate.category.deliveryFee',
  PARTS_SURCHARGE: 'chargeRate.category.partsSurcharge',
}

const TIME_BAND_KEYS: Readonly<Record<string, MessageKey>> = {
  OFFICE: 'chargeRate.timeBand.office',
  NON_OFFICE: 'chargeRate.timeBand.nonOffice',
  MIDNIGHT: 'chargeRate.timeBand.midnight',
}

const AREA_KEYS: Readonly<Record<string, MessageKey>> = {
  CORE4: 'chargeRate.area.core4',
  GUANGDONG: 'chargeRate.area.guangdong',
  OTHER: 'chargeRate.area.other',
}

const DEVICE_CLASS_KEYS: Readonly<Record<string, MessageKey>> = {
  MAIN: 'chargeRate.deviceClass.main',
  TOUCH_PC: 'chargeRate.deviceClass.touchPc',
  PRINTER_OTHER: 'chargeRate.deviceClass.printerOther',
}

const UNIT_KEYS: Readonly<Record<string, MessageKey>> = {
  HOUR: 'chargeRate.unit.hour',
  CALL: 'chargeRate.unit.call',
  PIECE: 'chargeRate.unit.piece',
  TRIP: 'chargeRate.unit.trip',
  '3W': 'chargeRate.unit.threeWeeks',
  PERCENT: 'chargeRate.unit.percent',
}

const REGION_KEYS: Readonly<Record<string, MessageKey>> = {
  CN: 'chargeRate.region.CN',
  HK: 'chargeRate.region.HK',
}

/** 表格按价目表原文的顺序排，不依赖后端的字典序 */
const CATEGORY_ORDER = new Map<string, number>(
  CHARGE_CATEGORIES.map((code, index) => [code, index]),
)
const TIME_BANDS = ['OFFICE', 'NON_OFFICE', 'MIDNIGHT']
const AREAS = ['CORE4', 'GUANGDONG', 'OTHER']
const DEVICE_CLASSES = ['MAIN', 'TOUCH_PC', 'PRINTER_OTHER']

function labelOf(
  map: Readonly<Record<string, MessageKey>>,
  value: string | null,
): string {
  if (!value) {
    return '—'
  }

  const key = map[value]
  return key ? t(key) : value
}

function orderIndex(list: readonly string[], value: string | null): number {
  return value === null ? -1 : list.indexOf(value)
}

function compare(a: ChargeRate, b: ChargeRate): number {
  return (
    (CATEGORY_ORDER.get(a.category) ?? CHARGE_CATEGORIES.length) -
      (CATEGORY_ORDER.get(b.category) ?? CHARGE_CATEGORIES.length) ||
    orderIndex(TIME_BANDS, a.timeBand) - orderIndex(TIME_BANDS, b.timeBand) ||
    orderIndex(AREAS, a.area) - orderIndex(AREAS, b.area) ||
    orderIndex(DEVICE_CLASSES, a.deviceClass) -
      orderIndex(DEVICE_CLASSES, b.deviceClass)
  )
}

const regionOptions = computed(() =>
  [...new Set(rates.value.map((rate) => rate.region))].sort(),
)

const categoryOptions = computed(() => {
  const present = new Set(rates.value.map((rate) => rate.category))
  return CHARGE_CATEGORIES.filter((code) => present.has(code))
})

const filtered = computed(() =>
  rates.value
    .filter(
      (rate) =>
        (region.value === '' || rate.region === region.value) &&
        (category.value === '' || rate.category === category.value),
    )
    .sort(compare),
)

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value)
}

function priceOf(rate: ChargeRate): string {
  return rate.unit === 'PERCENT'
    ? `${rate.amount}%`
    : formatMoney(rate.amount, rate.currency)
}

function minimumOf(rate: ChargeRate): string {
  if (rate.minQty !== null) {
    return t('chargeRate.minHours', { qty: rate.minQty })
  }

  if (rate.minAmount !== null) {
    return formatMoney(rate.minAmount, rate.currency)
  }

  return '—'
}

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    rates.value = await chargeRateApi.list()
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="charge-rate">
    <header class="toolbar">
      <div>
        <h1>{{ t('chargeRate.title') }}</h1>
        <p class="subtitle">{{ t('chargeRate.subtitle') }}</p>
      </div>
      <el-tag effect="plain" round data-testid="effective-from">
        {{ t('chargeRate.effectiveFrom') }}
      </el-tag>
    </header>

    <div class="filters">
      <el-select
        v-model="region"
        class="filter"
        :teleported="false"
        :placeholder="t('chargeRate.filter.allRegions')"
        :aria-label="t('chargeRate.filter.region')"
        data-testid="region-filter"
      >
        <el-option value="" :label="t('chargeRate.filter.allRegions')" />
        <el-option
          v-for="code in regionOptions"
          :key="code"
          :value="code"
          :label="labelOf(REGION_KEYS, code)"
        />
      </el-select>

      <el-select
        v-model="category"
        class="filter"
        :teleported="false"
        :placeholder="t('chargeRate.filter.allCategories')"
        :aria-label="t('chargeRate.filter.category')"
        data-testid="category-filter"
      >
        <el-option value="" :label="t('chargeRate.filter.allCategories')" />
        <el-option
          v-for="code in categoryOptions"
          :key="code"
          :value="code"
          :label="labelOf(CATEGORY_KEYS, code)"
        />
      </el-select>
    </div>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="filtered.length === 0"
      :empty-text="t('chargeRate.empty')"
      @retry="load"
    >
      <el-table
        :data="filtered"
        row-key="id"
        stripe
        class="table"
        data-testid="charge-rate-table"
      >
        <el-table-column
          :label="t('chargeRate.columns.category')"
          min-width="150"
        >
          <template #default="{ row }">
            <span class="category">{{ labelOf(CATEGORY_KEYS, row.category) }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('chargeRate.columns.timeBand')" width="110">
          <template #default="{ row }">
            {{ labelOf(TIME_BAND_KEYS, row.timeBand) }}
          </template>
        </el-table-column>

        <el-table-column :label="t('chargeRate.columns.area')" min-width="150">
          <template #default="{ row }">
            {{ labelOf(AREA_KEYS, row.area) }}
          </template>
        </el-table-column>

        <el-table-column
          :label="t('chargeRate.columns.deviceClass')"
          min-width="150"
        >
          <template #default="{ row }">
            {{ labelOf(DEVICE_CLASS_KEYS, row.deviceClass) }}
          </template>
        </el-table-column>

        <el-table-column :label="t('chargeRate.columns.unit')" width="110">
          <template #default="{ row }">
            {{ labelOf(UNIT_KEYS, row.unit) }}
          </template>
        </el-table-column>

        <el-table-column
          :label="t('chargeRate.columns.price')"
          width="120"
          align="right"
        >
          <template #default="{ row }">
            <span class="price">{{ priceOf(row) }}</span>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('chargeRate.columns.minimum')"
          width="120"
          align="right"
        >
          <template #default="{ row }">{{ minimumOf(row) }}</template>
        </el-table-column>

        <el-table-column
          :label="t('chargeRate.columns.note')"
          min-width="220"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ row.note ?? '—' }}</template>
        </el-table-column>
      </el-table>
    </PageState>
  </main>
</template>

<style scoped>
.charge-rate {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.subtitle {
  max-width: 760px;
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.filter {
  width: 220px;
}

.category {
  font-weight: 500;
}

.price {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.table {
  width: 100%;
}
</style>
