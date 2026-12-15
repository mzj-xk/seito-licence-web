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
      <div class="toolbar__title">
        <h1>{{ t('clients.list.title') }}</h1>
        <p class="subtitle">
          {{ t('clients.list.subtitle') }} ·
          {{ t('clients.list.count', { count: clients.length }) }}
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

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="clients.length === 0"
      :empty-text="t('clients.list.empty')"
      @retry="load"
    >
      <ul class="cards">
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
  margin-bottom: 20px;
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
