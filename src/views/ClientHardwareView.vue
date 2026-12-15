<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import { clientsApi } from '@/api/clients'
import { errorCodeOf } from '@/api/http'
import HardwareCard from '@/components/hardware/HardwareCard.vue'
import PageState from '@/components/PageState.vue'
import type { ClientHardware } from '@/types/hardware'

const { t } = useI18n()
const route = useRoute()

const clientCode = String(route.params.clientCode ?? '')
const data = ref<ClientHardware | null>(null)
const loading = ref(false)
const errorCode = ref<number | null>(null)

async function load(): Promise<void> {
  loading.value = true
  errorCode.value = null

  try {
    data.value = await clientsApi.listHardware(clientCode)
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
  <main class="client-hardware">
    <header class="toolbar">
      <div>
        <RouterLink :to="{ name: 'client-list' }" class="back">
          {{ t('hardware.list.back') }}
        </RouterLink>
        <h1 data-testid="client-name">
          {{ data?.client.name ?? clientCode }}
        </h1>
        <p class="subtitle">{{ t('hardware.list.subtitle') }}</p>
      </div>

      <span v-if="data" class="total">
        {{ t('hardware.list.total', { count: data.hardware.length }) }}
      </span>
    </header>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="data !== null && data.hardware.length === 0"
      :empty-text="t('hardware.list.empty')"
      @retry="load"
    >
      <div class="grid" data-testid="hardware-grid">
        <HardwareCard
          v-for="item in data?.hardware ?? []"
          :key="item.id"
          :hardware="item"
        />
      </div>
    </PageState>
  </main>
</template>

<style scoped>
.client-hardware {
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
  margin: 4px 0 0;
  font-size: 22px;
}

.back {
  font-size: 13px;
  text-decoration: none;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.total {
  color: var(--color-text-muted);
  font-size: 13px;
  white-space: nowrap;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
</style>
