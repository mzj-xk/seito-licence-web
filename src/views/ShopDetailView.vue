<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { errorCodeOf } from '@/api/http'
import { shopsApi } from '@/api/shops'
import ClientField from '@/components/ClientField.vue'
import PageState from '@/components/PageState.vue'
import type { ShopHardware } from '@/types/hardware'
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

function selectTab(tab: Tab): void {
  activeTab.value = tab
  void router.replace({ query: { ...route.query, tab } })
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
        <RouterLink :to="backTo" class="back">
          <span aria-hidden="true">←</span>
          {{ t('shops.detail.back') }}
        </RouterLink>

        <div class="title-row">
          <h1 data-testid="shop-name">{{ detail?.name ?? shopCode }}</h1>
          <span class="chip mono">{{ shopCode }}</span>
          <span v-if="detail" class="chip">
            {{ t(`clients.region.${detail.region}`) }}
          </span>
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

      <span v-if="hardware" class="chip">
        {{ t('hardware.list.total', { count: hardware.hardware.length }) }}
      </span>
    </header>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="false"
      @retry="load"
    >
      <nav class="tabs" role="tablist">
        <button
          v-for="tab in TABS"
          :key="tab"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab"
          :class="['tab', { 'tab--active': activeTab === tab }]"
          :data-testid="`tab-${tab}`"
          @click="selectTab(tab)"
        >
          {{ t(`shops.detail.tabs.${tab}`) }}
        </button>
      </nav>

      <section
        v-if="activeTab === 'basic' && detail"
        class="panel"
        data-testid="panel-basic"
      >
        <dl class="fields">
          <ClientField
            :label="t('shops.detail.basic.code')"
            :value="detail.shopCode"
            mono
          />
          <ClientField
            :label="t('shops.detail.basic.client')"
            :value="detail.client.name"
          />
          <ClientField
            :label="t('shops.detail.basic.nameZh')"
            :value="detail.name"
          />
          <ClientField
            :label="t('shops.detail.basic.nameEn')"
            :value="text(detail.nameEn)"
          />
          <ClientField
            :label="t('shops.detail.basic.region')"
            :value="t(`clients.region.${detail.region}`)"
          />
          <ClientField
            :label="t('shops.detail.basic.address')"
            :value="text(detail.address)"
          />
          <ClientField
            :label="t('shops.detail.basic.contact')"
            :value="text(detail.contact)"
          />
          <ClientField
            :label="t('shops.detail.basic.tel')"
            :value="text(detail.tel)"
            mono
          />
          <ClientField
            :label="t('shops.detail.basic.maActive')"
            :value="
              detail.maActive
                ? t('shops.detail.basic.inWarranty')
                : t('shops.detail.basic.noWarranty')
            "
          />
        </dl>
      </section>

      <section
        v-if="activeTab === 'hardware'"
        class="panel"
        data-testid="panel-hardware"
      >
        <p v-if="hardware && hardware.hardware.length === 0" class="empty">
          {{ t('hardware.list.empty') }}
        </p>
        <div v-else class="table-wrap">
          <table class="hw-table">
            <thead>
              <tr>
                <th>{{ t('shops.detail.hardware.category') }}</th>
                <th>{{ t('shops.detail.hardware.model') }}</th>
                <th>{{ t('shops.detail.hardware.sn') }}</th>
                <th>{{ t('shops.detail.hardware.status') }}</th>
                <th>{{ t('shops.detail.hardware.currentStart') }}</th>
                <th>{{ t('shops.detail.hardware.currentEnd') }}</th>
                <th>{{ t('shops.detail.hardware.currentType') }}</th>
                <th>{{ t('shops.detail.hardware.type') }}</th>
                <th>{{ t('shops.detail.hardware.start') }}</th>
                <th>{{ t('shops.detail.hardware.end') }}</th>
                <th>{{ t('shops.detail.hardware.startUse') }}</th>
                <th>{{ t('shops.detail.hardware.location') }}</th>
                <th>{{ t('shops.detail.hardware.remark') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in hardware?.hardware ?? []"
                :key="item.id"
                :data-testid="`hardware-${item.sn}`"
              >
                <td>{{ item.equipmentType?.nameZh ?? t('common.notSet') }}</td>
                <td>{{ item.model.nameEn ?? item.model.nameZh }}</td>
                <td class="mono">{{ item.sn }}</td>
                <td>{{ t(`shops.detail.deviceStatus.${item.status}`) }}</td>
                <td>{{ dateText(item.currentWarrantyStart) }}</td>
                <td>{{ dateText(item.currentWarrantyEnd) }}</td>
                <td>
                  {{
                    t(
                      `hardware.warranty.${item.currentWarrantyScope ?? item.warrantyScope}`,
                    )
                  }}
                </td>
                <td>{{ t(`hardware.warranty.${item.warrantyScope}`) }}</td>
                <td>{{ dateText(item.warrantyStart) }}</td>
                <td>{{ dateText(item.warrantyEnd) }}</td>
                <td>{{ dateText(item.startUseDate) }}</td>
                <td>
                  {{ text(item.location) }}
                  <template v-if="item.locationAdditional">
                    / {{ item.locationAdditional }}
                  </template>
                </td>
                <td>{{ text(item.remark) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        v-if="activeTab === 'remote' && detail"
        class="panel"
        data-testid="panel-remote"
      >
        <dl class="fields">
          <ClientField
            :label="t('shops.detail.remote.broadband')"
            :value="text(detail.broadbandCompany)"
          />
          <ClientField
            :label="t('shops.detail.remote.broadbandExpiry')"
            :value="dateText(detail.broadbandExpiry)"
          />
          <ClientField
            :label="t('shops.detail.remote.fixedIp')"
            :value="
              detail.fixedIp
                ? t('shops.detail.remote.yes')
                : t('shops.detail.remote.no')
            "
          />
          <ClientField
            :label="t('shops.detail.remote.currentIp')"
            :value="text(detail.currentIp)"
            mono
          />
          <ClientField
            :label="t('shops.detail.remote.updatedAt')"
            :value="dateTimeText(detail.remoteUpdatedAt)"
          />
          <ClientField
            :label="t('shops.detail.remote.method1')"
            :value="text(detail.method1)"
          />
          <ClientField
            :label="t('shops.detail.remote.port')"
            :value="numberText(detail.port1)"
            mono
          />
          <ClientField
            :label="t('shops.detail.remote.method2')"
            :value="text(detail.method2)"
          />
          <ClientField
            :label="t('shops.detail.remote.port')"
            :value="numberText(detail.port2)"
            mono
          />
          <ClientField
            :label="t('shops.detail.remote.contact')"
            :value="text(detail.remoteContact)"
          />
        </dl>

        <div class="remark">
          <span class="remark__label">
            {{ t('shops.detail.remote.remark') }}
          </span>
          <p class="remark__body" data-testid="remote-remark">
            {{ text(detail.remoteRemark) }}
          </p>
        </div>
      </section>
    </PageState>
  </main>
</template>

<style scoped>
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  color: var(--color-text-muted);
  font-size: 13px;
  text-decoration: none;
}

.back:hover {
  color: var(--color-primary-strong);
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

.chip {
  padding: 2px 8px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: 12px;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--color-border);
}

.tab {
  padding: 10px 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--color-text-muted);
  font-size: 14px;
  cursor: pointer;
}

.tab:hover {
  color: var(--color-text);
}

.tab--active {
  border-bottom-color: var(--color-primary-strong);
  color: var(--color-primary-strong);
  font-weight: 600;
}

.panel {
  padding: 18px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px 24px;
  margin: 0;
}

.empty {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 14px;
}

.table-wrap {
  overflow-x: auto;
}

.hw-table {
  width: 100%;
  min-width: 1100px;
  border-collapse: collapse;
  font-size: 13px;
}

.hw-table th,
.hw-table td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: middle;
  white-space: nowrap;
}

.hw-table thead th {
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
}

.hw-table tbody tr:last-child td {
  border-bottom: 0;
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
