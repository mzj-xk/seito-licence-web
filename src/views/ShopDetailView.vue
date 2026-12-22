<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { shopsApi } from '@/api/shops'
import PageState from '@/components/PageState.vue'
import { formatAddress } from '@/utils/address'
import type { HardwareItem, ShopHardware } from '@/types/hardware'
import type { ShopDetail } from '@/types/shop'

const TABS = ['basic', 'hardware', 'remote'] as const
type Tab = (typeof TABS)[number]

const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()

const shopCode = String(route.params.shopCode ?? '')

function readTab(value: unknown): Tab {
  return TABS.includes(value as Tab) ? (value as Tab) : 'basic'
}

const activeTab = ref<Tab>(readTab(route.query.tab))
const backTo = computed(() =>
  detail.value
    ? {
        name: 'client-detail',
        params: { clientCode: detail.value.client.clientCode },
      }
    : { name: 'client-list' },
)
const detail = ref<ShopDetail | null>(null)
const hardware = ref<ShopHardware | null>(null)
const loading = ref(false)
const errorCode = ref<number | null>(null)

function dateText(value: string | null): string {
  return value === null ? t('common.notSet') : d(new Date(value), 'short')
}

function dateTimeText(value: string | null): string {
  return value === null ? t('common.notSet') : d(new Date(value), 'long')
}

function numberText(value: number | null): string {
  return value === null ? t('common.notSet') : String(value)
}

function text(value: string | null): string {
  return value ?? t('common.notSet')
}

/** 点硬件行进入详情，展示该 SN 的全部维修记录 */
function openHardware(row: HardwareItem): void {
  if (!row.sn) return
  void router.push({ name: 'hardware-detail', params: { sn: row.sn } })
}

function syncTab(name: string | number): void {
  void router.replace({ query: { ...route.query, tab: String(name) } })
}

watch(
  () => route.query.tab,
  (value) => {
    activeTab.value = readTab(value)
  },
)

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    const [shop, hw] = await Promise.all([
      shopsApi.get(shopCode),
      shopsApi.hardware(shopCode),
    ])
    detail.value = shop
    hardware.value = hw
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
  <main class="shop-detail">
    <header class="toolbar">
      <div class="toolbar__title">
        <el-button
          tag="router-link"
          link
          type="info"
          :icon="ArrowLeft"
          class="back"
          :to="backTo"
        >
          {{ t('shops.detail.back') }}
        </el-button>

        <div class="title-row">
          <h1 data-testid="shop-name">{{ detail?.name ?? shopCode }}</h1>
          <el-tag type="info" effect="plain" size="small" round class="mono">
            {{ shopCode }}
          </el-tag>
          <el-tag v-if="detail" type="info" effect="plain" size="small" round>
            {{ t(`clients.region.${detail.region}`) }}
          </el-tag>
        </div>

        <p v-if="detail" class="subtitle">
          {{ t('shops.detail.client') }}：
          <RouterLink
            :to="{
              name: 'client-detail',
              params: { clientCode: detail.client.clientCode },
            }"
          >
            {{ detail.client.name }}
          </RouterLink>
        </p>
      </div>

      <el-tag v-if="hardware" type="info" effect="plain" size="small" round>
        {{ t('hardware.list.total', { count: hardware.total }) }}
      </el-tag>
    </header>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="false"
      @retry="load"
    >
      <el-tabs v-model="activeTab" class="tabs" @tab-change="syncTab">

      <el-tab-pane name="basic">
        <template #label>
          <span data-testid="tab-basic">
            {{ t('shops.detail.tabs.basic') }}
          </span>
        </template>

        <section v-if="detail" class="panel" data-testid="panel-basic">
        <el-descriptions :column="3" border>
          <el-descriptions-item :label="t('shops.detail.basic.code')">
            <span class="mono">{{ detail.shopCode }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.client')">
            {{ detail.client.name }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.nameZh')">
            {{ detail.name }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.nameEn')">
            {{ text(detail.nameEn) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.region')">
            {{ t(`clients.region.${detail.region}`) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.address')">
            {{ text(formatAddress(detail)) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.contact')">
            {{ text(detail.contact) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.tel')">
            <span class="mono">{{ text(detail.tel) }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.basic.maActive')">
            {{
              detail.maActive
                ? t('shops.detail.basic.inWarranty')
                : t('shops.detail.basic.noWarranty')
            }}
          </el-descriptions-item>
        </el-descriptions>
      </section>
      </el-tab-pane>

      <el-tab-pane name="hardware">
        <template #label>
          <span data-testid="tab-hardware">
            {{ t('shops.detail.tabs.hardware') }}
          </span>
        </template>

        <section class="panel" data-testid="panel-hardware">
        <el-empty
          v-if="hardware && hardware.total === 0"
          :description="t('hardware.list.empty')"
          :image-size="96"
        />
        <el-table
          v-else
          :data="hardware?.hardware ?? []"
          row-key="id"
          stripe
          class="hw-table"
          data-testid="hardware-table"
          @row-click="openHardware"
        >
          <el-table-column
            :label="t('shops.detail.hardware.category')"
            min-width="120"
          >
            <template #default="{ row }">
              {{ row.equipmentType?.nameZh ?? t('common.notSet') }}
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.model')" min-width="150">
            <template #default="{ row }">
              {{ row.model.nameEn ?? row.model.nameZh }}
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.sn')" min-width="170">
            <template #default="{ row }">
              <span class="mono">{{ row.sn }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.status')" width="100">
            <template #default="{ row }">
              {{ t(`shops.detail.deviceStatus.${row.status}`) }}
            </template>
          </el-table-column>

          <el-table-column
            :label="t('shops.detail.hardware.currentStart')"
            width="120"
          >
            <template #default="{ row }">
              {{ dateText(row.currentWarrantyStart) }}
            </template>
          </el-table-column>

          <el-table-column
            :label="t('shops.detail.hardware.currentEnd')"
            width="120"
          >
            <template #default="{ row }">
              {{ dateText(row.currentWarrantyEnd) }}
            </template>
          </el-table-column>

          <el-table-column
            :label="t('shops.detail.hardware.currentType')"
            min-width="130"
          >
            <template #default="{ row }">
              {{
                t(
                  `hardware.warranty.${row.currentWarrantyScope ?? row.warrantyScope}`,
                )
              }}
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.type')" min-width="130">
            <template #default="{ row }">
              {{ t(`hardware.warranty.${row.warrantyScope}`) }}
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.start')" width="120">
            <template #default="{ row }">
              {{ dateText(row.warrantyStart) }}
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.end')" width="120">
            <template #default="{ row }">
              {{ dateText(row.warrantyEnd) }}
            </template>
          </el-table-column>

          <el-table-column :label="t('shops.detail.hardware.startUse')" width="120">
            <template #default="{ row }">
              {{ dateText(row.startUseDate) }}
            </template>
          </el-table-column>

          <el-table-column
            :label="t('shops.detail.hardware.location')"
            min-width="160"
            show-overflow-tooltip
          >
            <template #default="{ row }">
              {{ text(row.location) }}
              <template v-if="row.locationAdditional">
                / {{ row.locationAdditional }}
              </template>
            </template>
          </el-table-column>

          <el-table-column
            :label="t('shops.detail.hardware.remark')"
            min-width="160"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ text(row.remark) }}</template>
          </el-table-column>
        </el-table>
      </section>
      </el-tab-pane>

      <el-tab-pane name="remote">
        <template #label>
          <span data-testid="tab-remote">
            {{ t('shops.detail.tabs.remote') }}
          </span>
        </template>

        <section v-if="detail" class="panel" data-testid="panel-remote">
        <el-descriptions :column="3" border>
          <el-descriptions-item :label="t('shops.detail.remote.broadband')">
            {{ text(detail.broadbandCompany) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.broadbandExpiry')">
            {{ dateText(detail.broadbandExpiry) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.fixedIp')">
            {{
              detail.fixedIp
                ? t('shops.detail.remote.yes')
                : t('shops.detail.remote.no')
            }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.currentIp')">
            <span class="mono">{{ text(detail.currentIp) }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.updatedAt')">
            {{ dateTimeText(detail.remoteUpdatedAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.method1')">
            {{ text(detail.method1) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.port')">
            <span class="mono">{{ numberText(detail.port1) }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.method2')">
            {{ text(detail.method2) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.port')">
            <span class="mono">{{ numberText(detail.port2) }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('shops.detail.remote.contact')">
            {{ text(detail.remoteContact) }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="remark">
          <span class="remark__label">
            {{ t('shops.detail.remote.remark') }}
          </span>
          <p class="remark__body" data-testid="remote-remark">
            {{ text(detail.remoteRemark) }}
          </p>
        </div>
      </section>
      </el-tab-pane>
      </el-tabs>
    </PageState>
  </main>
</template>

<style scoped>
.hw-table :deep(.el-table__row) {
  cursor: pointer;
}

.shop-detail {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 20px;
}

.back {
  margin-bottom: 6px;
  font-size: 13px;
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}

.toolbar h1 {
  margin: 0;
  font-size: 22px;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}


.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}


.panel {
  padding: 18px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}




.remark {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--color-border);
}

.remark__label {
  color: var(--color-text-muted);
  font-size: 12px;
}

.remark__body {
  margin: 4px 0 0;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
