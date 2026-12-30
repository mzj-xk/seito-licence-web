<script setup lang="ts">
import { computed, onUnmounted, ref, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import en from 'element-plus/es/locale/lang/en'
import { ElMessage } from 'element-plus'
import {
  Aim,
  Bell,
  Box,
  Document,
  EditPen,
  Expand,
  Fold,
  Location,
  Money,
  OfficeBuilding,
  Promotion,
  Tickets,
} from '@element-plus/icons-vue'
import { authApi } from '@/api/auth'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import DebugBanner from '@/components/DebugBanner.vue'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import { connectRealtime, type JobRealtimeEvent, type RealtimeConnection } from '@/api/realtime'
import { useAuthStore } from '@/stores/auth'
import { useJobStore } from '@/stores/jobs'
import type { MessageKey } from '@/i18n/types'
import { readChrome } from '@/types/route-meta'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

/** 登录页等独立页面不渲染侧边栏与顶栏 */
const showChrome = computed(() => readChrome(route.meta))

const initials = computed(() => auth.staff?.initials ?? auth.staff?.name.slice(0, 1) ?? '')

// 窄屏默认收起侧边栏
const appMark = 'S'

const collapsed = ref(typeof window !== 'undefined' && window.innerWidth < 960)

interface NavItem {
  to: string
  labelKey: MessageKey
  icon: Component
  /** 归属该菜单的路由名（详情页也高亮对应列表） */
  names: string[]
}

const NAV_BUSINESS: NavItem[] = [
  {
    to: '/jobs',
    labelKey: 'nav.jobs',
    icon: Tickets,
    names: ['job-list', 'job-create', 'job-detail', 'job-history', 'record-detail'],
  },
  {
    to: '/clients',
    labelKey: 'nav.clients',
    icon: OfficeBuilding,
    names: ['client-list', 'client-detail', 'shop-detail', 'hardware-detail'],
  },
  {
    to: '/parts',
    labelKey: 'nav.parts',
    icon: Box,
    names: ['part-list', 'part-create', 'part-edit'],
  },
  {
    to: '/charge-rates',
    labelKey: 'nav.chargeRate',
    icon: Money,
    names: ['charge-rate-list'],
  },
]

const NAV_DEBUG: NavItem[] = [
  {
    to: '/shop-locations',
    labelKey: 'nav.shopLocations',
    icon: Location,
    names: ['shop-location-list'],
  },
  {
    to: '/location-test',
    labelKey: 'nav.locationTest',
    icon: Aim,
    names: ['location-test'],
  },
  {
    to: '/signature-test',
    labelKey: 'nav.signatureTest',
    icon: EditPen,
    names: ['signature-test'],
  },
  {
    to: '/delivery-test',
    labelKey: 'nav.deliveryTest',
    icon: Promotion,
    names: ['delivery-test'],
  },
  {
    to: '/push-test',
    labelKey: 'nav.push',
    icon: Bell,
    names: ['push-test'],
  },
  {
    to: '/logs',
    labelKey: 'nav.logs',
    icon: Document,
    names: ['logs'],
  },
]

const activeMenu = computed(() => {
  const name = String(route.name ?? '')
  const item = [...NAV_BUSINESS, ...NAV_DEBUG].find((entry) => entry.names.includes(name))
  return item?.to ?? '/jobs'
})

const sessionRevoked = ref(false)
let sessionConnection: RealtimeConnection | null = null

/** 登录后保持一条全局连接，只用来接收「会话被顶掉」的通知 */
watch(
  () => auth.signedIn,
  (signedIn) => {
    if (signedIn) {
      sessionConnection ??= connectRealtime(
        import.meta.env.VITE_WS_URL,
        {
          onSessionRevoked: () => {
            sessionRevoked.value = true
          },
          onJobEvent: handleJobEvent,
        },
        auth.token,
      )
      return
    }

    sessionConnection?.disconnect()
    sessionConnection = null
    sessionRevoked.value = false
  },
  { immediate: true },
)

onUnmounted(() => {
  sessionConnection?.disconnect()
  sessionConnection = null
})

const jobStore = useJobStore()

/** 数据库变更驱动的工单事件：提示 + 列表页自动刷新 */
function handleJobEvent(event: JobRealtimeEvent): void {
  ElMessage.info(`${event.type} · ${event.data.jobNo}`)

  if (route.name === 'job-list') {
    void jobStore.loadAll()
  }
}

function confirmSessionRevoked(): void {
  sessionRevoked.value = false
  auth.signOut()
  void router.push({ name: 'login' })
}

async function onAccountCommand(command: string): Promise<void> {
  if (command === 'sign-out') {
    // 先让服务端删掉会话，再清本地；失败也要清（token 可能已失效）
    await authApi.logout().catch(() => undefined)
    auth.signOut()
    void router.push({ name: 'login' })
  }
}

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
    <DebugBanner />

    <div v-if="showChrome" class="app-shell">
      <aside class="app-sidebar" :class="{ 'app-sidebar--collapsed': collapsed }">
        <RouterLink class="brand" :to="{ name: 'job-list' }">
          <span class="brand__mark" aria-hidden="true">{{ appMark }}</span>
          <span v-if="!collapsed" class="brand__text">{{ t('common.appName') }}</span>
        </RouterLink>

        <el-menu
          class="app-menu"
          :default-active="activeMenu"
          :collapse="collapsed"
          :collapse-transition="false"
          router
        >
          <el-menu-item-group :title="collapsed ? '' : t('nav.groupBusiness')">
            <el-menu-item v-for="item in NAV_BUSINESS" :key="item.to" :index="item.to">
              <el-icon><component :is="item.icon" /></el-icon>
              <template #title>{{ t(item.labelKey) }}</template>
            </el-menu-item>
          </el-menu-item-group>

          <el-menu-item-group :title="collapsed ? '' : t('nav.groupDebug')">
            <el-menu-item v-for="item in NAV_DEBUG" :key="item.to" :index="item.to">
              <el-icon><component :is="item.icon" /></el-icon>
              <template #title>{{ t(item.labelKey) }}</template>
            </el-menu-item>
          </el-menu-item-group>
        </el-menu>
      </aside>

      <div class="app-content">
        <header class="app-topbar">
          <el-button
            class="app-topbar__toggle"
            link
            :icon="collapsed ? Expand : Fold"
            :aria-label="collapsed ? t('nav.expand') : t('nav.collapse')"
            :title="collapsed ? t('nav.expand') : t('nav.collapse')"
            @click="collapsed = !collapsed"
          />

          <div class="app-topbar__right">
            <LocaleSwitcher />
            <el-dropdown v-if="auth.signedIn" trigger="click" @command="onAccountCommand">
              <button class="account" type="button" data-testid="account-trigger">
                <span class="account__avatar" aria-hidden="true">{{ initials }}</span>
                <span class="account__name">{{ auth.staff?.name }}</span>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item disabled data-testid="account-staff-id">
                    {{ auth.staff?.staffId }}
                  </el-dropdown-item>
                  <el-dropdown-item command="sign-out" divided data-testid="account-sign-out">
                    {{ t('auth.signOut') }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </header>

        <main class="app-main">
          <RouterView />
        </main>
      </div>
    </div>

    <main v-else class="app-main app-main--bare">
      <RouterView />
    </main>

    <ConfirmDialog
      :open="sessionRevoked"
      :title="t('auth.sessionRevokedTitle')"
      :message="t('auth.sessionRevokedBody')"
      :confirm-label="t('common.confirm')"
      :cancel-label="t('common.cancel')"
      :show-cancel="false"
      @confirm="confirmSessionRevoked"
      @cancel="confirmSessionRevoked"
    />
  </el-config-provider>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
}

/* 左侧导航：白底 + 右分隔线，独立滚动 */
.app-sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  width: 232px;
  height: 100vh;
  overflow: hidden;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  transition: width 0.2s ease;
}

.app-sidebar--collapsed {
  width: 64px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 18px 14px;
  color: var(--color-text);
  text-decoration: none;
  white-space: nowrap;
}

.brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}

.brand__text {
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
}

.app-menu {
  flex: 1 1 auto;
  overflow-y: auto;
  border-right: none;
  padding: 4px 8px 16px;
}

.app-sidebar--collapsed .app-menu {
  padding: 4px 6px 16px;
}

.app-sidebar--collapsed :deep(.el-menu-item-group__title) {
  display: none;
}

.app-content {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

/* 顶栏：毛玻璃材质，滚动时内容在下方浮动 */
.app-topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px var(--layout-pad);
  background: rgb(255 255 255 / 78%);
  border-bottom: 1px solid rgb(15 53 87 / 8%);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
}

.app-topbar__toggle {
  color: var(--color-text-muted);
  font-size: 18px;
}

.app-topbar__right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.account {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 4px 4px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.account:hover {
  background: var(--color-surface-muted);
}

.account__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgb(13 99 165 / 12%);
  color: var(--color-primary-strong);
  font-size: 12px;
  font-weight: 600;
}

.account__name {
  max-width: 140px;
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-main {
  flex: 1 1 auto;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
}

.app-main--bare {
  min-height: 100vh;
}
</style>
