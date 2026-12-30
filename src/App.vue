<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import en from 'element-plus/es/locale/lang/en'
import { ElMessage } from 'element-plus'
import { authApi } from '@/api/auth'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import DebugBanner from '@/components/DebugBanner.vue'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import { connectRealtime, type JobRealtimeEvent, type RealtimeConnection } from '@/api/realtime'
import { useAuthStore } from '@/stores/auth'
import { useJobStore } from '@/stores/jobs'
import { readChrome } from '@/types/route-meta'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

/** 登录页等独立页面不渲染顶栏 */
const showChrome = computed(() => readChrome(route.meta))

const initials = computed(() => auth.staff?.initials ?? auth.staff?.name.slice(0, 1) ?? '')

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
    <div class="app-top">
      <DebugBanner />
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
              <RouterLink :to="{ name: 'charge-rate-list' }">
                {{ t('nav.chargeRate') }}
              </RouterLink>
              <RouterLink :to="{ name: 'location-test' }">
                {{ t('nav.locationTest') }}
              </RouterLink>
              <RouterLink :to="{ name: 'signature-test' }">
                {{ t('nav.signatureTest') }}
              </RouterLink>
              <RouterLink :to="{ name: 'delivery-test' }">
                {{ t('nav.deliveryTest') }}
              </RouterLink>
              <RouterLink :to="{ name: 'shop-location-list' }">
                {{ t('nav.shopLocations') }}
              </RouterLink>
              <RouterLink :to="{ name: 'push-test' }">
                {{ t('nav.push') }}
              </RouterLink>
              <RouterLink :to="{ name: 'logs' }">
                {{ t('nav.logs') }}
              </RouterLink>
              <!-- 数据库调试入口暂时屏蔽；路由本身保留，直接访问 /database 仍可用 -->
              <!-- <RouterLink :to="{ name: 'db-browser' }">
              {{ t('nav.database') }}
            </RouterLink> -->
            </nav>
          </div>
          <div class="app-header__right">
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
            <LocaleSwitcher />
          </div>
        </div>
      </header>
    </div>

    <main class="app-main">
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
/* 横幅 + 顶栏整体吸顶：横幅折行高度不定，包一层 sticky 容器比给顶栏写死 top 偏移更稳 */
.app-top {
  position: sticky;
  top: 0;
  z-index: 20;
  width: 100%;
}

/* Apple 风格顶栏：半透明材质 + 细分隔线，内容随滚动在毛玻璃上浮动 */
.app-header {
  width: 100%;
  background: rgb(255 255 255 / 72%);
  border-bottom: 1px solid rgb(15 53 87 / 8%);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
}

.app-header__inner {
  display: flex;
  flex-wrap: nowrap;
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
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px 24px;
  min-width: 0;
}

.app-header__right {
  display: flex;
  flex: 0 0 auto;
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
  flex-wrap: nowrap;
  gap: 4px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.app-nav::-webkit-scrollbar {
  display: none;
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
