<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { errorCodeOf } from '@/api/http'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ErrorAlert from '@/components/ErrorAlert.vue'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import { safeRedirect } from '@/router/guards'
import { useAuthStore } from '@/stores/auth'

/** 该工号已有活跃会话：需要用户二次确认后才顶掉旧会话 */
const SESSION_ACTIVE = 409200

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

const form = reactive({
  staffId: '',
  code: '',
})

const canSend = computed(() => form.staffId.trim() !== '')
const canVerify = computed(() => /^\d{6}$/.test(form.code.trim()))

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
  } catch (error) {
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
          :disabled="!canSend"
          :loading="sending"
          data-testid="login-send-code"
        >
          {{ sending ? t('login.sending') : t('login.sendCode') }}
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
            :disabled="sending"
            data-testid="login-resend"
            @click="sendOtp"
          >
            {{ sending ? t('login.sending') : t('login.resend') }}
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
