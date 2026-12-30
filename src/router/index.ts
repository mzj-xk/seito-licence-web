import { watch } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import { i18n } from '@/i18n'
import type { MessageKey } from '@/i18n/types'
import { readTitleKey, type AppRouteMeta } from '@/types/route-meta'
import { installGuards } from './guards'

const DEFAULT_TITLE_KEY: MessageKey = 'common.appName'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { titleKey: 'login.title', chrome: false, public: true } satisfies AppRouteMeta,
    },
    {
      path: '/jobs',
      name: 'job-list',
      component: () => import('@/views/JobListView.vue'),
      meta: { titleKey: 'jobs.list.title' } satisfies AppRouteMeta,
    },
    {
      path: '/jobs/new',
      name: 'job-create',
      component: () => import('@/views/JobCreateView.vue'),
      meta: { titleKey: 'jobs.form.title' } satisfies AppRouteMeta,
    },
    {
      path: '/jobs/history',
      name: 'job-history',
      component: () => import('@/views/JobHistoryView.vue'),
      meta: { titleKey: 'jobs.history.title' } satisfies AppRouteMeta,
    },
    {
      path: '/jobs/:jobId',
      name: 'job-detail',
      component: () => import('@/views/JobDetailView.vue'),
      meta: { titleKey: 'jobs.detail.title' } satisfies AppRouteMeta,
    },
    {
      path: '/clients',
      name: 'client-list',
      component: () => import('@/views/ClientListView.vue'),
      meta: { titleKey: 'clients.list.title' } satisfies AppRouteMeta,
    },
    {
      path: '/clients/:clientCode',
      name: 'client-detail',
      component: () => import('@/views/ClientDetailView.vue'),
      meta: { titleKey: 'clients.detail.title' } satisfies AppRouteMeta,
    },
    {
      path: '/shops/:shopCode',
      name: 'shop-detail',
      component: () => import('@/views/ShopDetailView.vue'),
      meta: { titleKey: 'shops.detail.title' } satisfies AppRouteMeta,
    },
    {
      path: '/shops/:shopCode/hardware',
      redirect: (to) => ({
        name: 'shop-detail',
        params: { shopCode: to.params.shopCode },
        query: { tab: 'hardware' },
      }),
    },
    {
      path: '/hardware/:sn',
      name: 'hardware-detail',
      component: () => import('@/views/HardwareDetailView.vue'),
      meta: { titleKey: 'hardware.detail.title' } satisfies AppRouteMeta,
    },
    {
      path: '/location-test',
      name: 'location-test',
      component: () => import('@/views/LocationTestView.vue'),
      meta: { titleKey: 'locationTest.title' } satisfies AppRouteMeta,
    },
    {
      path: '/signature-test',
      name: 'signature-test',
      component: () => import('@/views/SignatureTestView.vue'),
      meta: { titleKey: 'signatureTest.title' } satisfies AppRouteMeta,
    },
    {
      path: '/delivery-test',
      name: 'delivery-test',
      component: () => import('@/views/DeliveryTestView.vue'),
      meta: { titleKey: 'deliveryTest.title' } satisfies AppRouteMeta,
    },
    {
      path: '/push-test',
      name: 'push-test',
      component: () => import('@/views/PushTestView.vue'),
      meta: { titleKey: 'push.title' } satisfies AppRouteMeta,
    },
    {
      path: '/records/:srNo',
      name: 'record-detail',
      component: () => import('@/views/RecordDetailView.vue'),
      meta: { titleKey: 'records.title' } satisfies AppRouteMeta,
    },
    {
      path: '/parts',
      name: 'part-list',
      component: () => import('@/views/PartListView.vue'),
      meta: { titleKey: 'parts.list.title' } satisfies AppRouteMeta,
    },
    {
      path: '/parts/new',
      name: 'part-create',
      component: () => import('@/views/PartFormView.vue'),
      meta: { titleKey: 'parts.form.createTitle' } satisfies AppRouteMeta,
    },
    {
      path: '/parts/:code/edit',
      name: 'part-edit',
      component: () => import('@/views/PartFormView.vue'),
      meta: { titleKey: 'parts.form.editTitle' } satisfies AppRouteMeta,
    },
    {
      path: '/charge-rates',
      name: 'charge-rate-list',
      component: () => import('@/views/ChargeRateView.vue'),
      meta: { titleKey: 'chargeRate.title' } satisfies AppRouteMeta,
    },
    {
      path: '/shop-locations',
      name: 'shop-location-list',
      component: () => import('@/views/ShopLocationListView.vue'),
      meta: { titleKey: 'shopLocations.title' } satisfies AppRouteMeta,
    },
    {
      path: '/logs',
      name: 'logs',
      component: () => import('@/views/LogsView.vue'),
      meta: { titleKey: 'logs.title' } satisfies AppRouteMeta,
    },
    {
      path: '/database',
      name: 'db-browser',
      component: () => import('@/views/DbBrowserView.vue'),
      meta: { titleKey: 'db.title' } satisfies AppRouteMeta,
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { titleKey: 'notFound.title', public: true } satisfies AppRouteMeta,
    },
  ],
})

installGuards(router)

export function applyDocumentTitle(titleKey?: MessageKey): void {
  document.title = i18n.global.t(titleKey ?? DEFAULT_TITLE_KEY)
}

function syncTitle(to: RouteLocationNormalized): void {
  applyDocumentTitle(readTitleKey(to.meta))
}

router.afterEach(syncTitle)

watch(i18n.global.locale, () => {
  applyDocumentTitle(readTitleKey(router.currentRoute.value.meta))
})

export default router
