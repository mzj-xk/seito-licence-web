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
        <RouterLink :to="{ name: 'client-list' }">
          {{ t('nav.clients') }}
        </RouterLink>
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
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 28px;
  min-width: 0;
}

.app-header__left > strong {
  white-space: nowrap;
}

.app-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
}

.app-nav a {
  padding: 6px 2px;
  border-bottom: 2px solid transparent;
  color: rgb(255 255 255 / 80%);
  font-size: 16px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.app-nav a:hover,
.app-nav a.router-link-active {
  color: #fff;
}

.app-nav a.router-link-active {
  border-bottom-color: #fff;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  width: 100%;
  padding: 12px var(--layout-pad);
  background: var(--color-primary);
  color: #fff;
}

@media (max-width: 520px) {
  .app-header__left {
    gap: 6px 16px;
  }

  .app-nav {
    gap: 6px 16px;
  }

  .app-nav a {
    font-size: 15px;
  }
}
</style>
