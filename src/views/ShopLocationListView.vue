<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PageState from '@/components/PageState.vue'
import { shopLocationsApi } from '@/api/shop-locations'
import { errorCodeOf } from '@/api/http'
import type { ShopLocationRow } from '@/types/shop'

const { t, d } = useI18n()

const locations = ref<ShopLocationRow[]>([])
const loading = ref(false)
const errorCode = ref<number | null>(null)

function formatCoord(value: number): string {
  return value.toFixed(6)
}

function formatUpdatedAt(value: string): string {
  return d(new Date(value), 'short')
}

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    locations.value = await shopLocationsApi.list()
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="shop-locations">
    <header class="toolbar">
      <div>
        <h1>{{ t('shopLocations.title') }}</h1>
        <p class="subtitle">{{ t('shopLocations.subtitle') }}</p>
      </div>
      <el-tag effect="plain" round data-testid="row-count">
        {{ locations.length }}
      </el-tag>
    </header>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="locations.length === 0"
      :empty-text="t('shopLocations.empty')"
      @retry="load"
    >
      <el-table
        :data="locations"
        row-key="shopCode"
        stripe
        class="table"
        data-testid="shop-location-table"
      >
        <el-table-column
          :label="t('shopLocations.columns.shopCode')"
          width="120"
        >
          <template #default="{ row }">
            <RouterLink
              class="shop-link"
              :to="{ name: 'shop-detail', params: { shopCode: row.shopCode } }"
            >
              {{ row.shopCode }}
            </RouterLink>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.shopName')"
          min-width="180"
        >
          <template #default="{ row }">{{ row.shopName ?? '—' }}</template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.address')"
          min-width="220"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ row.address ?? '—' }}</template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.lat')"
          width="110"
          align="right"
        >
          <template #default="{ row }">
            <span class="coord">{{ formatCoord(row.lat) }}</span>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.lng')"
          width="120"
          align="right"
        >
          <template #default="{ row }">
            <span class="coord">{{ formatCoord(row.lng) }}</span>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.coordSystem')"
          width="110"
        >
          <template #default="{ row }">
            <el-tag
              :type="row.coordSystem === 'WGS84' ? 'info' : 'warning'"
              effect="plain"
            >
              {{ row.coordSystem }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.accuracy')"
          width="120"
        >
          <template #default="{ row }">{{ row.accuracy ?? '—' }}</template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.addressHash')"
          width="130"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="hash">{{ row.addressHash }}</span>
          </template>
        </el-table-column>

        <el-table-column
          :label="t('shopLocations.columns.updatedAt')"
          width="120"
        >
          <template #default="{ row }">
            {{ formatUpdatedAt(row.updatedAt) }}
          </template>
        </el-table-column>
      </el-table>
    </PageState>
  </main>
</template>

<style scoped>
.shop-locations {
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

.shop-link {
  color: var(--color-primary);
  text-decoration: none;
}

.shop-link:hover {
  text-decoration: underline;
}

.coord {
  font-variant-numeric: tabular-nums;
}

.hash {
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  color: var(--color-text-muted);
}

.table {
  width: 100%;
}
</style>
