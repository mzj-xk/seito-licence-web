<script setup lang="ts">
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'

const { t } = useI18n()
const router = useRouter()

const form = reactive({
  username: '',
  password: '',
})

const canSubmit = computed(
  () => form.username.trim() !== '' && form.password !== '',
)

async function submit(): Promise<void> {
  if (!canSubmit.value) {
    return
  }

  await router.push({ name: 'job-list' })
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

      <el-form
        class="login__form"
        :model="form"
        label-position="top"
        novalidate
        @submit.prevent="submit"
      >
        <el-form-item :label="t('login.username')">
          <el-input
            v-model="form.username"
            autocomplete="username"
            :placeholder="t('login.usernamePlaceholder')"
            data-testid="login-username"
          />
        </el-form-item>

        <el-form-item :label="t('login.password')">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            autocomplete="current-password"
            :placeholder="t('login.passwordPlaceholder')"
            data-testid="login-password"
          />
        </el-form-item>

        <el-button
          class="login__submit"
          native-type="submit"
          type="primary"
          :disabled="!canSubmit"
          data-testid="login-submit"
        >
          {{ t('login.submit') }}
        </el-button>
      </el-form>
    </section>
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

.login__form .el-form-item {
  margin-bottom: 18px;
}

.login__submit {
  width: 100%;
  margin-top: 4px;
}
</style>
