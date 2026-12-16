<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import en from 'element-plus/es/locale/lang/en'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import { readChrome } from '@/types/route-meta'

const { t, locale } = useI18n()
const route = useRoute()

/** 登录页等独立页面不渲染顶栏 */
const showChrome = computed(() => readChrome(route.meta))

/** Element Plus 组件的语言（分页、日期、空态等内置文案）跟随应用语言 */
const elLocale = computed(() => {
  switch (locale.value) {
    case 'zh-CN':
      return zhCn
    case 'en':
      return en
    default:
      return zhTw
  }
})
</script>

<template>
  <el-config-provider :locale="elLocale">
    <header v-if="showChrome" class="app-header">
      <div class="app-header__inner">
        <div class="app-header__left">
          <RouterLink class="brand" :to="{ name: 'job-list' }">
            {{ t('common.appName') }}
          </RouterLink>
          <nav class="app-nav">
            <RouterLink :to="{ name: 'job-list' }">
              {{ t('nav.jobs') }}
            </RouterLink>
            <RouterLink :to="{ name: 'client-list' }">
              {{ t('nav.clients') }}
            </RouterLink>
            <RouterLink :to="{ name: 'part-list' }">
              {{ t('nav.parts') }}
            </RouterLink>
          </nav>
        </div>
        <LocaleSwitcher />
      </div>
    </header>

    <main class="app-main">
      <RouterView />
    </main>
  </el-config-provider>
</template>

<style scoped>
/* Apple 风格顶栏：半透明材质 + 细分隔线，内容随滚动在毛玻璃上浮动 */
.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  width: 100%;
  background: rgb(255 255 255 / 72%);
  border-bottom: 1px solid rgb(15 53 87 / 8%);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
}

.app-header__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 10px var(--layout-pad);
}

.app-header__left {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
  min-width: 0;
}

.brand {
  color: var(--color-text);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-decoration: none;
  white-space: nowrap;
}

.app-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

/* 导航做成胶囊，选中态用淡色底而非下划线（更接近 Apple 的分段控件） */
.app-nav a {
  padding: 6px 14px;
  border-radius: 999px;
  color: var(--color-text-muted);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.app-nav a:hover {
  background: rgb(15 53 87 / 6%);
  color: var(--color-text);
}

.app-nav a.router-link-active {
  background: rgb(13 99 165 / 10%);
  color: var(--color-primary-strong);
}

.app-main {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
}

@media (max-width: 640px) {
  .app-header__left {
    gap: 6px 12px;
  }

  .app-nav a {
    padding: 5px 10px;
    font-size: 13px;
  }
}
</style>
