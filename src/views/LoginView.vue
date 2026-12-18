<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { ApiError, errorCodeOf } from '@/api/http'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ErrorAlert from '@/components/ErrorAlert.vue'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import { safeRedirect } from '@/router/guards'
import { useAuthStore } from '@/stores/auth'

/** 该工号已有活跃会话：需要用户二次确认后才顶掉旧会话 */
const SESSION_ACTIVE = 409200
/** 验证码重发冷却中：不当错误提示，直接按服务端剩余秒数走倒计时 */
const OTP_SEND_COOLDOWN = 429200
/** 旧版本后端不返回冷却字段时的兜底值 */
const DEFAULT_COOLDOWN_SEC = 60

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const step = ref<'staff' | 'code'>('staff')
const sending = ref(false)
const verifying = ref(false)
const errorCode = ref<number | null>(null)
const emailMasked = ref('')
const sessionActive = ref(false)

/** 重发冷却倒计时（剩余秒）；按截止时间算而不是递减，标签页节流也不漂移；冷却是按工号算的，换工号不沿用 */
const cooldownSec = ref(0)
const cooldownStaffId = ref('')
let cooldownEndsAtMs = 0
let cooldownTimer: ReturnType<typeof setInterval> | undefined

const form = reactive({
  staffId: '',
  code: '',
})

const canSend = computed(() => form.staffId.trim() !== '')
const canVerify = computed(() => /^\d{6}$/.test(form.code.trim()))
const cooling = computed(
  () =>
    cooldownSec.value > 0 &&
    form.staffId.trim() === cooldownStaffId.value,
)

const sendLabel = computed(() => {
  if (cooling.value) {
    return t('login.resendIn', { seconds: cooldownSec.value })
  }

  return sending.value ? t('login.sending') : t('login.sendCode')
})

const resendLabel = computed(() => {
  if (cooling.value) {
    return t('login.resendIn', { seconds: cooldownSec.value })
  }

  return sending.value ? t('login.sending') : t('login.resend')
})

function startCooldown(endsAtMs: number): void {
  if (cooldownTimer !== undefined) {
    clearInterval(cooldownTimer)
    cooldownTimer = undefined
  }

  cooldownStaffId.value = form.staffId.trim()
  cooldownEndsAtMs = endsAtMs
  cooldownSec.value = Math.max(0, Math.ceil((endsAtMs - Date.now()) / 1000))

  if (cooldownSec.value <= 0) {
    return
  }

  cooldownTimer = setInterval(() => {
    cooldownSec.value = Math.max(
      0,
      Math.ceil((cooldownEndsAtMs - Date.now()) / 1000),
    )

    if (cooldownSec.value <= 0 && cooldownTimer !== undefined) {
      clearInterval(cooldownTimer)
      cooldownTimer = undefined
    }
  }, 1000)
}

/** 429200 的冷却截止时间：优先 data.cooldownEndsAt，其次 retryAfterSec，兜底完整冷却 */
function cooldownEndsAtOf(error: unknown): number {
  if (error instanceof ApiError) {
    const details = error.details as
      | { retryAfterSec?: unknown; cooldownEndsAt?: unknown }
      | undefined

    if (typeof details?.cooldownEndsAt === 'string') {
      const ms = Date.parse(details.cooldownEndsAt)
      if (!Number.isNaN(ms)) {
        return ms
      }
    }

    if (typeof details?.retryAfterSec === 'number') {
      return Date.now() + details.retryAfterSec * 1000
    }
  }

  return Date.now() + DEFAULT_COOLDOWN_SEC * 1000
}

onBeforeUnmount(() => {
  if (cooldownTimer !== undefined) {
    clearInterval(cooldownTimer)
  }
})

async function sendOtp(): Promise<void> {
  if (!canSend.value || sending.value) {
    return
  }

  sending.value = true
  errorCode.value = null

  try {
    const result = await authApi.sendOtp(form.staffId.trim())
    emailMasked.value = result.emailMasked
    form.code = ''
    step.value = 'code'

    const endsAt = result.cooldownEndsAt
      ? Date.parse(result.cooldownEndsAt)
      : Number.NaN
    startCooldown(
      Number.isNaN(endsAt)
        ? Date.now() + DEFAULT_COOLDOWN_SEC * 1000
        : endsAt,
    )
  } catch (error) {
    // 冷却期内重发：按服务端截止时间进入倒计时，已发出的码仍有效
    if (errorCodeOf(error) === OTP_SEND_COOLDOWN) {
      startCooldown(cooldownEndsAtOf(error))
      return
    }

    errorCode.value = errorCodeOf(error) ?? 0
  } finally {
    sending.value = false
  }
}

async function verify(force = false): Promise<void> {
  if (!canVerify.value || verifying.value) {
    return
  }

  verifying.value = true
  errorCode.value = null

  try {
    const result = await authApi.verifyOtp(
      form.staffId.trim(),
      form.code.trim(),
      force,
    )
    auth.signIn(result)
    await router.push(safeRedirect(route.query.redirect) ?? { name: 'job-list' })
  } catch (error) {
    const code = errorCodeOf(error)

    // 已有活跃会话：先弹确认框，验证码不核销，确认后可用同一个码重试
    if (code === SESSION_ACTIVE) {
      sessionActive.value = true
      return
    }

    errorCode.value = code ?? 0
  } finally {
    verifying.value = false
  }
}

async function confirmForceSignIn(): Promise<void> {
  sessionActive.value = false
  await verify(true)
}

function cancelForceSignIn(): void {
  sessionActive.value = false
}

function changeStaff(): void {
  step.value = 'staff'
  form.code = ''
  errorCode.value = null
}
</script>

<template>
  <main class="login">
    <div class="login__locale">
      <LocaleSwitcher />
    </div>

    <section class="login__card">
      <h1 class="login__title">{{ t('common.appName') }}</h1>
      <p class="login__subtitle">{{ t('common.subtitle') }}</p>

      <ErrorAlert :code="errorCode" test-id="login-error" />

      <el-form
        v-if="step === 'staff'"
        class="login__form"
        :model="form"
        label-position="top"
        novalidate
        @submit.prevent="sendOtp"
      >
        <el-form-item :label="t('login.staffId')">
          <el-input
            v-model="form.staffId"
            autocomplete="username"
            :maxlength="32"
            :placeholder="t('login.staffIdPlaceholder')"
            data-testid="login-staff-id"
          />
        </el-form-item>

        <el-button
          class="login__submit"
          native-type="submit"
          type="primary"
          :disabled="!canSend || cooling"
          :loading="sending"
          data-testid="login-send-code"
        >
          {{ sendLabel }}
        </el-button>
      </el-form>

      <el-form
        v-else
        class="login__form"
        :model="form"
        label-position="top"
        novalidate
        @submit.prevent="verify()"
      >
        <p class="login__hint" data-testid="login-sent-to">
          {{ t('login.sentTo', { email: emailMasked, minutes: 10 }) }}
        </p>

        <el-form-item :label="t('login.code')">
          <el-input
            v-model="form.code"
            autocomplete="one-time-code"
            inputmode="numeric"
            :maxlength="6"
            :placeholder="t('login.codePlaceholder')"
            data-testid="login-code"
          />
        </el-form-item>

        <el-button
          class="login__submit"
          native-type="submit"
          type="primary"
          :disabled="!canVerify"
          :loading="verifying"
          data-testid="login-verify"
        >
          {{ verifying ? t('login.verifying') : t('login.verify') }}
        </el-button>

        <div class="login__links">
          <el-button
            link
            type="primary"
            :disabled="sending || cooling"
            data-testid="login-resend"
            @click="sendOtp"
          >
            {{ resendLabel }}
          </el-button>
          <el-button link data-testid="login-change-staff" @click="changeStaff">
            {{ t('login.changeStaff') }}
          </el-button>
        </div>
      </el-form>
    </section>

    <ConfirmDialog
      :open="sessionActive"
      :title="t('login.sessionActiveTitle')"
      :message="t('login.sessionActiveBody', { staffId: form.staffId.trim() })"
      :confirm-label="t('login.forceSignIn')"
      :cancel-label="t('common.cancel')"
      :busy="verifying"
      @confirm="confirmForceSignIn"
      @cancel="cancelForceSignIn"
    />
  </main>
</template>

<style scoped>
.login {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px var(--layout-pad);
  background: var(--color-bg);
}

.login__locale {
  position: absolute;
  top: 20px;
  right: var(--layout-pad);
}

.login__card {
  width: 100%;
  max-width: 380px;
  padding: 32px 28px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.login__title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.login__subtitle {
  margin: 4px 0 24px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.login__hint {
  margin: 0 0 16px;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.5;
}

.login__form .el-form-item {
  margin-bottom: 18px;
}

.login__submit {
  width: 100%;
  margin-top: 4px;
}

.login__links {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
}
</style>
