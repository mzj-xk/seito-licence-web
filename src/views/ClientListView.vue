<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { clientsApi } from '@/api/clients'
import { errorCodeOf } from '@/api/http'
import { shopsApi } from '@/api/shops'
import PageState from '@/components/PageState.vue'
import type { ClientSummary } from '@/types/client'
import type { ShopSummary } from '@/types/shop'

const MODES = ['clients', 'shops'] as const
type Mode = (typeof MODES)[number]

const { t } = useI18n()

const mode = ref<Mode>('clients')
const clients = ref<ClientSummary[]>([])
const shops = ref<ShopSummary[]>([])
const loading = ref(false)
const errorCode = ref<number | null>(null)
const keyword = ref('')

const total = computed(() =>
  mode.value === 'clients' ? clients.value.length : shops.value.length,
)

let debounceTimer: ReturnType<typeof setTimeout> | undefined

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    const kw = keyword.value.trim() || undefined
    if (mode.value === 'clients') {
      clients.value = await clientsApi.list(kw)
    } else {
      shops.value = await shopsApi.list(kw)
    }
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

function selectMode(next: Mode): void {
  if (mode.value === next) {
    return
  }
  mode.value = next
  void load()
}

watch(keyword, () => {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void load()
  }, 300)
})

onMounted(() => {
  void load()
})

onUnmounted(() => {
  clearTimeout(debounceTimer)
})
</script>

<template>
  <main class="client-list">
    <header class="toolbar">
      <div class="toolbar__title">
        <h1>{{ t('clients.list.title') }}</h1>
        <p class="subtitle">
          {{ t('clients.list.subtitle') }} ·
          {{
            mode === 'clients'
              ? t('clients.list.count', { count: total })
              : t('clients.list.shopCountAll', { count: total })
          }}
        </p>
      </div>

      <input
        v-model="keyword"
        type="search"
        class="search"
        data-testid="client-search"
        :placeholder="t('clients.list.searchPlaceholder')"
      />
    </header>

    <div class="modes" role="group" :aria-label="t('clients.list.title')">
      <button
        v-for="item in MODES"
        :key="item"
        type="button"
        :class="['mode', { 'mode--active': mode === item }]"
        :aria-pressed="mode === item"
        :data-testid="`mode-${item}`"
        @click="selectMode(item)"
      >
        {{
          item === 'clients'
            ? t('clients.list.modeClients')
            : t('clients.list.modeShops')
        }}
      </button>
    </div>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="total === 0"
      :empty-text="
        mode === 'clients'
          ? t('clients.list.empty')
          : t('clients.list.shopEmpty')
      "
      @retry="load"
    >
      <ul v-if="mode === 'clients'" class="cards">
        <li
          v-for="client in clients"
          :key="client.clientCode"
          class="card"
          :data-testid="`client-${client.clientCode}`"
        >
          <div class="card__head">
            <h2 class="card__name">{{ client.name }}</h2>
            <span class="card__region">
              {{ t(`clients.region.${client.region}`) }}
            </span>
          </div>

          <p v-if="client.chainName" class="card__chain">
            {{ t('clients.list.chain') }}：{{ client.chainName }}
          </p>

          <p class="card__meta">
            <span class="mono">{{ client.clientCode }}</span>
            <span v-if="client.tel">{{ client.tel }}</span>
            <span v-if="client.email">{{ client.email }}</span>
          </p>

          <div class="card__foot">
            <span class="card__shops">
              {{ t('clients.list.shopCount', { count: client.shopCount }) }}
            </span>
            <RouterLink
              class="card__link"
              :to="{
                name: 'client-detail',
                params: { clientCode: client.clientCode },
              }"
              :data-testid="`open-${client.clientCode}`"
            >
              {{ t('clients.list.viewShops') }}
            </RouterLink>
          </div>
        </li>
      </ul>

      <ul v-else class="cards">
        <li
          v-for="shop in shops"
          :key="shop.shopCode"
          class="card"
          :data-testid="`shop-${shop.shopCode}`"
        >
          <div class="card__head">
            <h2 class="card__name">{{ shop.name }}</h2>
            <span class="card__region">
              {{ t(`clients.region.${shop.region}`) }}
            </span>
          </div>

          <p class="card__chain">
            {{ t('clients.list.shopClient') }}：{{ shop.clientName }}
          </p>

          <p class="card__meta">
            <span class="mono">{{ shop.shopCode }}</span>
            <span v-if="shop.address">{{ shop.address }}</span>
          </p>

          <div class="card__foot">
            <span
              :class="[
                'card__status',
                { 'card__status--off': !shop.maActive },
              ]"
            >
              {{
                shop.maActive
                  ? t('clients.detail.shops.inWarranty')
                  : t('clients.detail.shops.noWarranty')
              }}
            </span>
            <RouterLink
              class="card__link"
              :to="{
                name: 'shop-detail',
                params: { shopCode: shop.shopCode },
              }"
              :data-testid="`open-${shop.shopCode}`"
            >
              {{ t('clients.list.viewShops') }}
            </RouterLink>
          </div>
        </li>
      </ul>
    </PageState>
  </main>
</template>

<style scoped>
.client-list {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 16px;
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

.search {
  flex: 1 1 240px;
  max-width: 340px;
  padding: 9px 14px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  font-size: 14px;
}

.search:focus {
  border-color: var(--color-primary-strong);
  outline: 2px solid rgb(13 99 165 / 18%);
}

.modes {
  display: inline-flex;
  overflow: hidden;
  margin-bottom: 16px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
}

.mode {
  padding: 7px 18px;
  border: 0;
  background: none;
  color: var(--color-text-muted);
  font-size: 13px;
  cursor: pointer;
}

.mode + .mode {
  border-left: 1px solid var(--color-border);
}

.mode--active {
  background: #eaf2fb;
  color: var(--color-primary-strong);
  font-weight: 600;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  transition:
    box-shadow 0.15s ease,
    transform 0.15s ease;
}

.card:hover {
  box-shadow: 0 4px 14px rgb(15 53 87 / 12%);
  transform: translateY(-1px);
}

.card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.card__name {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.card__region {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: 12px;
  white-space: nowrap;
}

.card__chain {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px dashed var(--color-border);
}

.card__shops {
  color: var(--color-text-muted);
  font-size: 13px;
}

.card__status {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e7f4e8;
  color: #2e7d32;
  font-size: 12px;
}

.card__status--off {
  background: #f0f0f0;
  color: #616161;
}

.card__link {
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--color-bg);
  color: var(--color-primary-strong);
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.card__link:hover {
  background: #eaf2fb;
}

@media (max-width: 480px) {
  .search {
    max-width: none;
  }
}
</style>
