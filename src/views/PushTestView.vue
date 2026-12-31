<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { getToken, onMessage, type Messaging } from 'firebase/messaging'
import { devicesApi, type PushTestResult } from '@/api/devices'
import { errorCodeOf } from '@/api/http'
import ErrorAlert from '@/components/ErrorAlert.vue'
import { getMessagingIfSupported, vapidKey } from '@/firebase'

const { t } = useI18n()

const insecure =
  typeof location !== 'undefined' &&
  location.protocol !== 'https:' &&
  !['localhost', '127.0.0.1'].includes(location.hostname)

const supported = ref<boolean | null>(null)
const token = ref('')
/** 目标工号（单设备登录下，Web 与 App 通常是不同工号） */
const targetStaff = ref('')
const enabling = ref(false)
const sending = ref(false)
const errorCode = ref<number | null>(null)
const result = ref<PushTestResult | null>(null)

/** 浏览器推送需要 HTTPS/localhost + VAPID；局域网 HTTP 下直接禁用 */
const webPushBlocked = computed(() => insecure || !vapidKey)

let messaging: Messaging | null = null
let unsubscribe: (() => void) | null = null

async function enable(): Promise<void> {
  if (!vapidKey) {
    ElMessage.warning(t('push.vapidMissing'))
    return
  }

  enabling.value = true
  errorCode.value = null

  try {
    const permission = await Notification.requestPermission()

    if (permission !== 'granted') {
      ElMessage.warning(t('push.permissionDenied'))
      return
    }

    messaging ??= await getMessagingIfSupported()

    if (!messaging) {
      ElMessage.warning(t('push.unsupported'))
      return
    }

    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
    const value = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    })

    if (!value) {
      ElMessage.warning(t('push.noToken'))
      return
    }

    token.value = value
    await devicesApi.registerPushToken(value, 'web')
    ElMessage.success(t('push.registered'))

    unsubscribe?.()
    unsubscribe = onMessage(messaging, (payload) => {
      ElMessage.info(
        `${t('push.received')}: ${payload.data?.type ?? ''} ${payload.data?.jobNo ?? ''}`,
      )
    })
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
    ElMessage.error(t('push.enableFailed'))
  } finally {
    enabling.value = false
  }
}

async function send(): Promise<void> {
  sending.value = true
  errorCode.value = null

  try {
    result.value = await devicesApi.sendTestPush(token.value || undefined)

    if (result.value.reason === 'disabled') {
      ElMessage.warning(t('push.disabledHint'))
    } else if (result.value.reason === 'no-token') {
      ElMessage.warning(t('push.noTokenHint'))
    } else if (result.value.dryRun) {
      ElMessage.info(t('push.dryRunHint'))
    } else {
      ElMessage.success(
        t('push.sent', {
          success: result.value.successCount,
          failed: result.value.failureCount,
        }),
      )
    }
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
    ElMessage.error(t('push.sendFailed'))
  } finally {
    sending.value = false
  }
}

async function sendJpush(): Promise<void> {
  sending.value = true
  errorCode.value = null

  try {
    result.value = await devicesApi.sendTestPush(
      undefined,
      'jpush',
      targetStaff.value.trim() || undefined,
    )

    if (result.value.reason === 'disabled') {
      ElMessage.warning(t('push.disabledHint'))
    } else if (result.value.reason === 'no-token') {
      ElMessage.warning(t('push.noTokenHint'))
    } else if (result.value.dryRun) {
      ElMessage.info(t('push.dryRunHint'))
    } else {
      ElMessage.success(
        t('push.sent', {
          success: result.value.successCount,
          failed: result.value.failureCount,
        }),
      )
    }
  } catch (error) {
    errorCode.value = errorCodeOf(error) ?? 0
    ElMessage.error(t('push.sendFailed'))
  } finally {
    sending.value = false
  }
}

onMounted(async () => {
  supported.value = (await getMessagingIfSupported().catch(() => null)) !== null
})

onUnmounted(() => {
  unsubscribe?.()
})
</script>

<template>
  <main class="push-test">
    <header class="toolbar">
      <div>
        <h1>{{ t('push.title') }}</h1>
        <p class="subtitle">{{ t('push.subtitle') }}</p>
      </div>
    </header>

    <el-alert type="info" :closable="false" show-icon class="hint" :title="t('push.requirement')" />

    <section class="card">
      <el-descriptions :column="1" border>
        <el-descriptions-item :label="t('push.supported')">
          {{ supported === null ? t('common.loading') : supported ? t('push.yes') : t('push.no') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('push.vapid')">
          {{ vapidKey ? t('push.configured') : t('push.notConfigured') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('push.token')">
          <span class="mono token" data-testid="push-token">
            {{ token || t('push.tokenEmpty') }}
          </span>
        </el-descriptions-item>
      </el-descriptions>

      <div class="actions">
        <el-button
          type="primary"
          :loading="enabling"
          :disabled="supported === false || webPushBlocked"
          data-testid="enable-push"
          @click="enable"
        >
          {{ t('push.enable') }}
        </el-button>
        <el-button :loading="sending" data-testid="send-test-push" @click="send">
          {{ t('push.send') }}
        </el-button>
        <el-button
          type="success"
          :loading="sending"
          data-testid="send-jpush-test"
          @click="sendJpush"
        >
          {{ t('push.sendJpush') }}
        </el-button>
      </div>

      <el-alert
        v-if="webPushBlocked"
        class="web-push-blocked"
        type="warning"
        :closable="false"
        show-icon
        :title="t('push.webPushUnavailable')"
      />

      <div class="jpush-target">
        <el-input
          v-model="targetStaff"
          class="jpush-target__input"
          clearable
          maxlength="7"
          :placeholder="t('push.targetStaffPlaceholder')"
          data-testid="jpush-target-staff"
        />
        <span class="jpush-target__hint">{{ t('push.targetStaffHint') }}</span>
      </div>

      <p class="jpush-hint" data-testid="jpush-hint">
        {{ t('push.jpushHint') }}
      </p>

      <el-descriptions v-if="result" :column="2" border class="result" data-testid="push-result">
        <el-descriptions-item :label="t('push.resultEnabled')">
          {{ result.enabled ? t('push.yes') : t('push.no') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('push.resultDryRun')">
          {{ result.dryRun ? t('push.yes') : t('push.no') }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('push.resultTokens')">
          {{ result.tokens }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('push.resultCounts')">
          {{ result.successCount }} / {{ result.failureCount }}
        </el-descriptions-item>
        <el-descriptions-item v-if="result.reason" :label="t('push.resultReason')">
          {{ result.reason }}
        </el-descriptions-item>
      </el-descriptions>

      <ErrorAlert :code="errorCode" test-id="push-error" />
    </section>
  </main>
</template>

<style scoped>
.push-test {
  width: 100%;
  padding: 24px var(--layout-pad) 48px;
}

.toolbar h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.hint {
  max-width: 900px;
  margin-bottom: 16px;
}

.web-push-blocked {
  margin-top: 12px;
}

.jpush-target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.jpush-target__input {
  width: 200px;
}

.jpush-target__hint {
  color: var(--color-text-muted);
  font-size: 12px;
}

.jpush-hint {
  margin: 8px 0 0;
  color: var(--color-text-muted);
  font-size: 12px;
}

.card {
  width: 100%;
  max-width: 900px;
  padding: 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.token {
  word-break: break-all;
  font-size: 12px;
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.result {
  margin-top: 16px;
}
</style>
