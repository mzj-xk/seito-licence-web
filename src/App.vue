<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView } from 'vue-router'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'

const { t } = useI18n()
</script>

<template>
  <header class="app-header">
    <div class="app-header__left">
      <strong>{{ t('common.appName') }}</strong>
      <nav class="app-nav">
        <RouterLink :to="{ name: 'job-list' }">{{ t('nav.jobs') }}</RouterLink>
        <RouterLink :to="{ name: 'part-list' }">{{ t('nav.parts') }}</RouterLink>
      </nav>
    </div>
    <LocaleSwitcher />
  </header>

  <RouterView />
</template>

<style scoped>
.app-header__left {
  display: flex;
  align-items: center;
  gap: 24px;
}

.app-nav {
  display: flex;
  gap: 16px;
}

.app-nav a {
  color: rgb(255 255 255 / 78%);
  font-size: 14px;
  text-decoration: none;
}

.app-nav a:hover,
.app-nav a.router-link-active {
  color: #fff;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 12px var(--layout-pad);
  background: var(--color-primary);
  color: #fff;
}
</style>
