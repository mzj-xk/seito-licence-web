<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { clientsApi } from '@/api/clients'
import { errorCodeOf } from '@/api/http'
import ClientField from '@/components/ClientField.vue'
import PageState from '@/components/PageState.vue'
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
        <RouterLink :to="{ name: 'client-list' }" class="back">
          <span aria-hidden="true">←</span>
          {{ t('clients.detail.back') }}
        </RouterLink>

        <div class="title-row">
          <h1 data-testid="client-name">
            {{ detail?.name ?? clientCode }}
          </h1>
          <span class="chip mono">{{ clientCode }}</span>
          <span v-if="detail?.chainName" class="chip">
            {{ detail.chainName }}
          </span>
        </div>

        <p v-if="detail?.nameEn" class="subtitle">{{ detail.nameEn }}</p>
      </div>

      <span v-if="detail" class="chip">
        {{ t('clients.list.shopCount', { count: detail.shopCount }) }}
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
          {{ t(`clients.detail.tabs.${tab}`) }}
        </button>
      </nav>

      <section
        v-if="activeTab === 'basic' && detail"
        class="panel"
        data-testid="panel-basic"
      >
        <dl class="fields">
          <ClientField
            :label="t('clients.detail.basic.code')"
            :value="detail.clientCode"
            mono
          />
          <ClientField
            :label="t('clients.detail.basic.nameZh')"
            :value="detail.name"
          />
          <ClientField
            :label="t('clients.detail.basic.nameEn')"
            :value="text(detail.nameEn)"
          />
          <ClientField
            :label="t('clients.detail.basic.chain')"
            :value="text(detail.chainName)"
          />
          <ClientField
            :label="t('clients.detail.basic.region')"
            :value="t(`clients.region.${detail.region}`)"
          />
          <ClientField
            :label="t('clients.detail.basic.address')"
            :value="text(detail.address)"
          />
          <ClientField
            :label="t('clients.detail.basic.tel')"
            :value="text(detail.tel)"
            mono
          />
          <ClientField
            :label="t('clients.detail.basic.fax')"
            :value="text(detail.fax)"
            mono
          />
          <ClientField
            :label="t('clients.detail.basic.email')"
            :value="text(detail.email)"
          />
        </dl>
      </section>

      <section
        v-if="activeTab === 'contract' && detail"
        class="panel"
        data-testid="panel-contract"
      >
        <dl class="fields">
          <ClientField
            :label="t('clients.detail.contract.maActive')"
            :value="
              detail.maActive
                ? t('clients.detail.contract.has')
                : t('clients.detail.contract.none')
            "
          />
          <ClientField
            :label="t('clients.detail.contract.status')"
            :value="t(`clients.detail.contract.${warrantyState}`)"
          />
          <ClientField
            :label="t('clients.detail.contract.start')"
            :value="dateText(detail.warrantyStart)"
          />
          <ClientField
            :label="t('clients.detail.contract.end')"
            :value="dateText(detail.warrantyEnd)"
          />
          <ClientField
            :label="t('clients.detail.contract.billName')"
            :value="text(detail.billName)"
          />
          <ClientField
            :label="t('clients.detail.contract.maName')"
            :value="text(detail.maName)"
          />
        </dl>

        <div v-if="detail.remark" class="remark">
          <span class="remark__label">
            {{ t('clients.detail.contract.remark') }}
          </span>
          <p class="remark__body">{{ detail.remark }}</p>
        </div>
      </section>

      <section
        v-if="activeTab === 'shops'"
        class="panel"
        data-testid="panel-shops"
      >
        <p v-if="shops.length === 0" class="empty">
          {{ t('clients.detail.shops.empty') }}
        </p>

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
              <span v-if="shop.address">{{ shop.address }}</span>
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

.empty {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 14px;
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
