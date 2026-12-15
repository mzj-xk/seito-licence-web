<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { clientsApi } from '@/api/clients'
import { errorCodeOf } from '@/api/http'
import PageState from '@/components/PageState.vue'
import type { ClientSummary } from '@/types/client'

const { t } = useI18n()

const clients = ref<ClientSummary[]>([])
const loading = ref(false)
const errorCode = ref<number | null>(null)
const keyword = ref('')

let debounceTimer: ReturnType<typeof setTimeout> | undefined

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    clients.value = await clientsApi.list(keyword.value.trim() || undefined)
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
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
      <div>
        <h1>{{ t('clients.list.title') }}</h1>
        <p class="subtitle">{{ t('clients.list.subtitle') }}</p>
      </div>

      <input
        v-model="keyword"
        type="search"
        class="search"
        data-testid="client-search"
        :placeholder="t('clients.list.searchPlaceholder')"
      />
    </header>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="clients.length === 0"
      :empty-text="t('clients.list.empty')"
      @retry="load"
    >
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t('clients.list.code') }}</th>
              <th>{{ t('clients.list.name') }}</th>
              <th>{{ t('clients.list.region') }}</th>
              <th>{{ t('clients.list.contact') }}</th>
              <th class="col-num">{{ t('clients.list.deviceCount') }}</th>
              <th class="col-actions">{{ t('clients.list.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="client in clients"
              :key="client.clientCode"
              :data-testid="`client-${client.clientCode}`"
            >
              <td class="mono">{{ client.clientCode }}</td>
              <td>{{ client.name }}</td>
              <td>{{ t(`clients.region.${client.region}`) }}</td>
              <td>
                {{ client.contact ?? t('jobs.detail.notSet') }}
                <template v-if="client.tel"> / {{ client.tel }}</template>
              </td>
              <td class="col-num">{{ client.deviceCount }}</td>
              <td class="col-actions">
                <RouterLink
                  :to="{
                    name: 'client-hardware',
                    params: { clientCode: client.clientCode },
                  }"
                  :data-testid="`hardware-${client.clientCode}`"
                >
                  {{ t('clients.list.viewHardware') }}
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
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
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.search {
  flex: 0 1 280px;
  min-width: 200px;
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font-size: 14px;
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.table th,
.table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: middle;
}

.table thead th {
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.table tbody tr:last-child td {
  border-bottom: 0;
}

.col-num {
  text-align: right;
  white-space: nowrap;
}

.col-actions {
  white-space: nowrap;
  text-align: right;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
}

.col-actions a {
  font-size: 13px;
}
</style>
