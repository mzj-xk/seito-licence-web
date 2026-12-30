<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Check, CopyDocument, Download, Refresh } from '@element-plus/icons-vue'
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
const copiedIndex = ref<number | null>(null)

let timer: ReturnType<typeof setInterval> | null = null
let copiedTimer: ReturnType<typeof setTimeout> | null = null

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

function lineText(line: LogLine): string {
  return `${line.time} [${line.level}] [${line.context ?? '-'}] ${line.message}`
}

async function writeClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  const area = document.createElement('textarea')

  area.value = text
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  document.execCommand('copy')
  area.remove()
}

async function copyLine(line: LogLine, index: number): Promise<void> {
  try {
    await writeClipboard(lineText(line))
    copiedIndex.value = index

    if (copiedTimer) {
      clearTimeout(copiedTimer)
    }

    copiedTimer = setTimeout(() => {
      copiedIndex.value = null
    }, 1200)
  } catch {
    // 剪贴板不可用时忽略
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

  if (copiedTimer) {
    clearTimeout(copiedTimer)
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
        <el-switch
          v-model="autoRefresh"
          :active-text="t('logs.autoRefresh')"
          data-testid="log-auto-refresh"
        />

        <el-button :icon="Refresh" data-testid="log-refresh" @click="load">
          {{ t('logs.refresh') }}
        </el-button>

        <el-button
          type="primary"
          :icon="Download"
          :disabled="!date"
          data-testid="log-download"
          @click="download"
        >
          {{ t('logs.download') }}
        </el-button>
      </div>
    </header>

    <section class="filters">
      <el-select
        v-model="date"
        class="filters__date"
        :placeholder="t('logs.date')"
        data-testid="log-date"
      >
        <el-option v-for="item in dates" :key="item" :label="item" :value="item" />
      </el-select>

      <el-select
        v-model="levels"
        class="filters__level"
        multiple
        collapse-tags
        :max-collapse-tags="2"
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

      <el-select v-model="tail" class="filters__tail" data-testid="log-tail">
        <el-option v-for="value in TAILS" :key="value" :label="String(value)" :value="value" />
      </el-select>

      <el-tag class="filters__total" effect="plain" round>
        {{ t('logs.total', { count: totalLines }) }}
      </el-tag>
    </section>

    <el-alert
      v-if="truncated"
      class="logs__notice"
      type="info"
      :closable="false"
      show-icon
      :title="t('logs.truncated', { count: tail })"
    />

    <PageState
      :loading="loading"
      :error-code="errorCode"
      :empty="lines.length === 0"
      :empty-text="t('logs.empty')"
      @retry="load"
    >
      <section class="log-panel">
        <div class="log-panel__head">
          <span>{{ t('logs.columns.time') }}</span>
          <span>{{ t('logs.columns.level') }}</span>
          <span>{{ t('logs.columns.context') }}</span>
          <span>{{ t('logs.columns.message') }}</span>
          <span aria-hidden="true"></span>
        </div>

        <div class="log-list" data-testid="log-list">
          <div
            v-for="(line, index) in lines"
            :key="`${line.time}-${index}`"
            class="log-row"
            data-testid="log-row"
          >
            <span class="log-row__time">{{ line.time }}</span>
            <el-tag
              :type="levelType(line.level)"
              size="small"
              effect="light"
              round
              class="log-row__level"
            >
              {{ line.level }}
            </el-tag>
            <span class="log-row__context">{{ line.context ?? '—' }}</span>
            <pre class="log-row__message">{{ line.message }}</pre>
            <el-button
              class="log-row__copy"
              link
              size="small"
              :icon="copiedIndex === index ? Check : CopyDocument"
              :title="copiedIndex === index ? t('logs.copied') : t('logs.copy')"
              :aria-label="copiedIndex === index ? t('logs.copied') : t('logs.copy')"
              data-testid="log-copy"
              @click="copyLine(line, index)"
            />
          </div>
        </div>
      </section>
    </PageState>
  </main>
</template>

<style scoped>
.logs {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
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

.toolbar__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.filters__date {
  width: 180px;
}

.filters__level {
  width: 260px;
}

.filters__tail {
  width: 120px;
}

.filters__total {
  font-variant-numeric: tabular-nums;
}

.logs__notice {
  margin-bottom: 12px;
}

.log-panel {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.log-panel__head {
  display: grid;
  grid-template-columns: 190px 96px 180px 1fr 32px;
  gap: 12px;
  padding: 10px 16px;
  background: var(--color-surface-muted);
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.log-list {
  max-height: calc(100vh - 340px);
  overflow: auto;
}

.log-row {
  display: grid;
  grid-template-columns: 190px 96px 180px 1fr 32px;
  gap: 12px;
  align-items: start;
  padding: 6px 16px;
  border-top: 1px solid var(--color-hairline);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
}

.log-row:first-child {
  border-top: none;
}

.log-row:nth-child(even) {
  background: #fbfcfd;
}

.log-row:hover {
  background: #f2f7fc;
}

.log-row__time {
  color: var(--color-text-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.log-row__level {
  justify-self: start;
}

.log-row__context {
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.log-row__message {
  margin: 0;
  color: var(--color-text);
  white-space: pre-wrap;
  word-break: break-word;
  font: inherit;
}

.log-row__copy {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.log-row:hover .log-row__copy,
.log-row__copy:focus-visible {
  opacity: 1;
}
</style>
