<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { clientsApi } from '@/api/clients'
import { errorCodeOf } from '@/api/http'
import ClientField from '@/components/ClientField.vue'
import HardwareCard from '@/components/hardware/HardwareCard.vue'
import PageState from '@/components/PageState.vue'
import type { ClientDetail } from '@/types/client'
import type { ClientHardware } from '@/types/hardware'

const TABS = ['basic', 'warranty', 'hardware', 'remote'] as const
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
const hardware = ref<ClientHardware | null>(null)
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
    const [client, hw] = await Promise.all([
      clientsApi.get(clientCode),
      clientsApi.listHardware(clientCode),
    ])
    detail.value = client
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
          <span v-if="detail" class="chip">
            {{ t(`clients.region.${detail.region}`) }}
          </span>
        </div>

        <p v-if="detail?.nameEn" class="subtitle">{{ detail.nameEn }}</p>
      </div>

      <span v-if="detail" class="chip">
        {{ t('clients.list.devices', { count: detail.deviceCount }) }}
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
            :label="t('clients.detail.basic.company')"
            :value="text(detail.company)"
          />
          <ClientField
            :label="t('clients.detail.basic.chain')"
            :value="text(detail.chainCode)"
            mono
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
            :label="t('clients.detail.basic.contact')"
            :value="text(detail.contact)"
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
        v-if="activeTab === 'warranty' && detail"
        class="panel"
        data-testid="panel-warranty"
      >
        <dl class="fields">
          <ClientField
            :label="t('clients.detail.warranty.contract')"
            :value="
              detail.maActive
                ? t('clients.detail.warranty.has')
                : t('clients.detail.warranty.none')
            "
          />
          <ClientField
            :label="t('clients.detail.warranty.status')"
            :value="t(`clients.detail.warranty.${warrantyState}`)"
          />
          <ClientField
            :label="t('clients.detail.warranty.start')"
            :value="dateText(detail.warrantyStart)"
          />
          <ClientField
            :label="t('clients.detail.warranty.end')"
            :value="dateText(detail.warrantyEnd)"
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
        <div v-else class="grid">
          <HardwareCard
            v-for="item in hardware?.hardware ?? []"
            :key="item.id"
            :hardware="item"
          />
        </div>
      </section>

      <section
        v-if="activeTab === 'remote' && detail"
        class="panel"
        data-testid="panel-remote"
      >
        <dl class="fields">
          <ClientField
            :label="t('clients.detail.remote.broadband')"
            :value="text(detail.remote.broadbandCompany)"
          />
          <ClientField
            :label="t('clients.detail.remote.broadbandExpiry')"
            :value="dateText(detail.remote.broadbandExpiry)"
          />
          <ClientField
            :label="t('clients.detail.remote.fixedIp')"
            :value="
              detail.remote.fixedIp
                ? t('clients.detail.remote.yes')
                : t('clients.detail.remote.no')
            "
          />
          <ClientField
            :label="t('clients.detail.remote.currentIp')"
            :value="text(detail.remote.currentIp)"
            mono
          />
          <ClientField
            :label="t('clients.detail.remote.updatedAt')"
            :value="dateTimeText(detail.remote.updatedAt)"
          />
          <ClientField
            :label="t('clients.detail.remote.method1')"
            :value="text(detail.remote.method1)"
          />
          <ClientField
            :label="t('clients.detail.remote.port')"
            :value="numberText(detail.remote.port1)"
            mono
          />
          <ClientField
            :label="t('clients.detail.remote.method2')"
            :value="text(detail.remote.method2)"
          />
          <ClientField
            :label="t('clients.detail.remote.port')"
            :value="numberText(detail.remote.port2)"
            mono
          />
          <ClientField
            :label="t('clients.detail.remote.contact')"
            :value="text(detail.remote.contact)"
          />
        </dl>

        <div class="remark">
          <span class="remark__label">
            {{ t('clients.detail.remote.remark') }}
          </span>
          <p class="remark__body" data-testid="remote-remark">
            {{ text(detail.remote.remark) }}
          </p>
        </div>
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

.empty {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 14px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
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
