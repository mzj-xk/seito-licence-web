<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PageState from '@/components/PageState.vue'
import { errorCodeOf } from '@/api/http'
import { logsApi } from '@/api/logs'
import type { LogLine } from '@/api/logs'
import type { MessageKey } from '@/i18n/types'

const { t } = useI18n()

const LEVELS = ['ERROR', 'WARN', 'LOG', 'DEBUG', 'VERBOSE'] as const
const LEVEL_KEYS: Record<(typeof LEVELS)[number], MessageKey> = {
  ERROR: 'logs.levels.ERROR',
  WARN: 'logs.levels.WARN',
  LOG: 'logs.levels.LOG',
  DEBUG: 'logs.levels.DEBUG',
  VERBOSE: 'logs.levels.VERBOSE',
}
const TAILS = [500, 1000, 2000, 5000] as const

const dates = ref<string[]>([])
const date = ref('')
const levels = ref<string[]>([])
const tail = ref(1000)
const lines = ref<LogLine[]>([])
const totalLines = ref(0)
const truncated = ref(false)
const loading = ref(false)
const errorCode = ref<number | null>(null)
const autoRefresh = ref(false)

let timer: ReturnType<typeof setInterval> | null = null

function levelType(level: string): 'danger' | 'warning' | 'primary' | 'info' {
  switch (level) {
    case 'ERROR':
      return 'danger'
    case 'WARN':
      return 'warning'
    case 'LOG':
      return 'primary'
    default:
      return 'info'
  }
}

async function loadDates(): Promise<void> {
  try {
    const result = await logsApi.dates()
    dates.value = result.dates

    if (!date.value) {
      date.value = result.dates[0] ?? ''
    }
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  }
}

async function load(): Promise<void> {
  if (!date.value) {
    lines.value = []
    totalLines.value = 0
    truncated.value = false
    return
  }

  loading.value = true
  errorCode.value = null

  try {
    const result = await logsApi.query({
      date: date.value,
      level: levels.value.join(','),
      tail: tail.value,
    })
    lines.value = result.lines
    totalLines.value = result.totalLines
    truncated.value = result.truncated
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    loading.value = false
  }
}

async function download(): Promise<void> {
  try {
    const blob = await logsApi.download(date.value || undefined)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `app-${date.value}.log`
    link.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
  }
}

watch([date, tail, () => levels.value.join(',')], load)

watch(autoRefresh, (enabled) => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }

  if (enabled) {
    timer = setInterval(load, 5000)
  }
})

onMounted(async () => {
  await loadDates()
  await load()
})

onUnmounted(() => {
  if (timer) {
    clearInterval(timer)
  }
})
</script>

<template>
  <main class="logs">
    <header class="toolbar">
      <div>
        <h1>{{ t('logs.title') }}</h1>
        <p class="subtitle">{{ t('logs.subtitle') }}</p>
      </div>

      <div class="toolbar__actions">
        <el-select
          v-model="date"
          class="toolbar__select"
          :placeholder="t('logs.date')"
          data-testid="log-date"
        >
          <el-option v-for="item in dates" :key="item" :label="item" :value="item" />
        </el-select>

        <el-select
          v-model="levels"
          class="toolbar__select"
          multiple
          collapse-tags
          clearable
          :placeholder="t('logs.level')"
          data-testid="log-level"
        >
          <el-option
            v-for="level in LEVELS"
            :key="level"
            :label="t(LEVEL_KEYS[level])"
            :value="level"
          />
        </el-select>

        <el-select
          v-model="tail"
          class="toolbar__select toolbar__select--small"
          data-testid="log-tail"
        >
          <el-option v-for="value in TAILS" :key="value" :label="String(value)" :value="value" />
        </el-select>

        <el-switch
          v-model="autoRefresh"
          :active-text="t('logs.autoRefresh')"
          data-testid="log-auto-refresh"
        />

        <el-button data-testid="log-refresh" @click="load">
          {{ t('logs.refresh') }}
        </el-button>

        <el-button type="primary" :disabled="!date" data-testid="log-download" @click="download">
          {{ t('logs.download') }}
        </el-button>
      </div>
    </header>

    <el-alert
      v-if="truncated"
      class="logs__notice"
      type="info"
      :closable="false"
      show-icon
      :title="t('logs.truncated', { count: tail })"
    />

    <div v-if="!loading && errorCode === null && lines.length > 0" class="logs__total">
      {{ t('logs.total', { count: totalLines }) }}
    </div>

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="lines.length === 0"
      :empty-text="t('logs.empty')"
      @retry="load"
    >
      <div class="log-list" data-testid="log-list">
        <div
          v-for="(line, index) in lines"
          :key="`${line.time}-${index}`"
          class="log-row"
          data-testid="log-row"
        >
          <span class="log-row__time">{{ line.time }}</span>
          <el-tag :type="levelType(line.level)" size="small" effect="dark" class="log-row__level">
            {{ line.level }}
          </el-tag>
          <span class="log-row__context">{{ line.context ?? '—' }}</span>
          <pre class="log-row__message">{{ line.message }}</pre>
        </div>
      </div>
    </PageState>
  </main>
</template>

<style scoped>
.logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
}

.toolbar h1 {
  margin: 0;
  font-size: 20px;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.toolbar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.toolbar__select {
  width: 200px;
}

.toolbar__select--small {
  width: 110px;
}

.logs__notice {
  margin: 0;
}

.logs__total {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.log-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  max-height: calc(100vh - 260px);
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

.log-row {
  display: grid;
  grid-template-columns: 190px 80px 140px 1fr;
  gap: 8px;
  padding: 4px 10px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  align-items: start;
}

.log-row:last-child {
  border-bottom: none;
}

.log-row__time {
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.log-row__level {
  justify-self: start;
}

.log-row__context {
  color: var(--el-text-color-regular);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.log-row__message {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
