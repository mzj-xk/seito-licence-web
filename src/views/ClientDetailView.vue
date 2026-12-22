<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { clientsApi } from '@/api/clients'
import { errorCodeOf } from '@/api/http'
import PageState from '@/components/PageState.vue'
import { formatAddress } from '@/utils/address'
import type { ClientDetail } from '@/types/client'
import type { ShopSummary } from '@/types/shop'

const TABS = ['basic', 'contract', 'shops'] as const
type Tab = (typeof TABS)[number]

const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()

const clientCode = String(route.params.clientCode ?? '')

function readTab(value: unknown): Tab {
  return TABS.includes(value as Tab) ? (value as Tab) : 'basic'
}

const activeTab = ref<Tab>(readTab(route.query.tab))
const detail = ref<ClientDetail | null>(null)
const shops = ref<ShopSummary[]>([])
const loading = ref(false)
const errorCode = ref<number | null>(null)

const warrantyState = computed<'active' | 'expired' | 'none'>(() => {
  if (!detail.value?.maActive) {
    return 'none'
  }

  const end = detail.value.warrantyEnd

  if (end !== null && new Date(end).getTime() < Date.now()) {
    return 'expired'
  }

  return 'active'
})

function dateText(value: string | null): string {
  return value === null ? t('common.notSet') : d(new Date(value), 'short')
}

function text(value: string | null): string {
  return value ?? t('common.notSet')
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
    const [client, shopList] = await Promise.all([
      clientsApi.get(clientCode),
      clientsApi.shops(clientCode),
    ])
    detail.value = client
    shops.value = shopList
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
  <main class="client-detail">
    <header class="toolbar">
      <div class="toolbar__title">
        <el-button
          tag="router-link"
          link
          type="info"
          :icon="ArrowLeft"
          class="back"
          :to="{ name: 'client-list' }"
        >
          {{ t('clients.detail.back') }}
        </el-button>

        <div class="title-row">
          <h1 data-testid="client-name">
            {{ detail?.name ?? clientCode }}
          </h1>
          <el-tag type="info" effect="plain" size="small" round class="mono">
            {{ clientCode }}
          </el-tag>
          <el-tag v-if="detail?.chainName" type="info" effect="plain" size="small" round>
            {{ detail.chainName }}
          </el-tag>
        </div>

        <p v-if="detail?.nameEn" class="subtitle">{{ detail.nameEn }}</p>
      </div>

      <el-tag v-if="detail" type="info" effect="plain" size="small" round>
        {{ t('clients.list.shopCount', { count: detail.shopCount }) }}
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
            {{ t('clients.detail.tabs.basic') }}
          </span>
        </template>

        <section v-if="detail" class="panel" data-testid="panel-basic">
        <el-descriptions :column="3" border>
          <el-descriptions-item :label="t('clients.detail.basic.code')">
            <span class="mono">{{ detail.clientCode }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.nameZh')">
            {{ detail.name }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.nameEn')">
            {{ text(detail.nameEn) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.chain')">
            {{ text(detail.chainName) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.region')">
            {{ t(`clients.region.${detail.region}`) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.address')">
            {{ text(formatAddress(detail)) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.tel')">
            <span class="mono">{{ text(detail.tel) }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.fax')">
            <span class="mono">{{ text(detail.fax) }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.basic.email')">
            {{ text(detail.email) }}
          </el-descriptions-item>
        </el-descriptions>
      </section>
      </el-tab-pane>

      <el-tab-pane name="contract">
        <template #label>
          <span data-testid="tab-contract">
            {{ t('clients.detail.tabs.contract') }}
          </span>
        </template>

        <section v-if="detail" class="panel" data-testid="panel-contract">
        <el-descriptions :column="3" border>
          <el-descriptions-item :label="t('clients.detail.contract.maActive')">
            {{
              detail.maActive
                ? t('clients.detail.contract.has')
                : t('clients.detail.contract.none')
            }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.contract.status')">
            {{ t(`clients.detail.contract.${warrantyState}`) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.contract.start')">
            {{ dateText(detail.warrantyStart) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.contract.end')">
            {{ dateText(detail.warrantyEnd) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.contract.billName')">
            {{ text(detail.billName) }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('clients.detail.contract.maName')">
            {{ text(detail.maName) }}
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="detail.remark" class="remark">
          <span class="remark__label">
            {{ t('clients.detail.contract.remark') }}
          </span>
          <p class="remark__body">{{ detail.remark }}</p>
        </div>
      </section>
      </el-tab-pane>

      <el-tab-pane name="shops">
        <template #label>
          <span data-testid="tab-shops">
            {{ t('clients.detail.tabs.shops') }}
          </span>
        </template>

        <section class="panel" data-testid="panel-shops">
        <el-empty
          v-if="shops.length === 0"
          :description="t('clients.detail.shops.empty')"
          :image-size="96"
        />

        <ul v-else class="shop-list">
          <li
            v-for="shop in shops"
            :key="shop.shopCode"
            class="shop-card"
            :data-testid="`shop-${shop.shopCode}`"
          >
            <div class="shop-card__head">
              <h2 class="shop-card__name">{{ shop.name }}</h2>
              <span
                :class="[
                  'shop-card__status',
                  { 'shop-card__status--off': !shop.maActive },
                ]"
              >
                {{
                  shop.maActive
                    ? t('clients.detail.shops.inWarranty')
                    : t('clients.detail.shops.noWarranty')
                }}
              </span>
            </div>

            <p class="shop-card__meta">
              <span class="mono">{{ shop.shopCode }}</span>
              <span v-if="formatAddress(shop)">{{ formatAddress(shop) }}</span>
            </p>

            <p v-if="shop.contact || shop.tel" class="shop-card__meta">
              <span v-if="shop.contact">{{ shop.contact }}</span>
              <span v-if="shop.tel">{{ shop.tel }}</span>
            </p>

            <RouterLink
              class="shop-card__link"
              :to="{ name: 'shop-detail', params: { shopCode: shop.shopCode } }"
              :data-testid="`open-${shop.shopCode}`"
            >
              {{ t('clients.detail.shops.viewShop') }}
            </RouterLink>
          </li>
        </ul>
      </section>
      </el-tab-pane>
      </el-tabs>
    </PageState>
  </main>
</template>

<style scoped>
.client-detail {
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


.shop-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.shop-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.shop-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.shop-card__name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
}

.shop-card__status {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e7f4e8;
  color: #2e7d32;
  font-size: 12px;
  white-space: nowrap;
}

.shop-card__status--off {
  background: #f0f0f0;
  color: #616161;
}

.shop-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.shop-card__link {
  align-self: flex-start;
  margin-top: auto;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--color-bg);
  color: var(--color-primary-strong);
  font-size: 13px;
  text-decoration: none;
}

.shop-card__link:hover {
  background: #eaf2fb;
}
</style>
