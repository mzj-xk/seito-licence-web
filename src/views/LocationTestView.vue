<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { geocodeApi, type GeocodeResult } from '@/api/geocode'
import { distanceMeters } from '@/utils/geo'
import {
  loadAmap,
  type AMapMap,
  type AMapMarker,
} from '@/utils/amap'

const { t } = useI18n()

const amapKey = import.meta.env.VITE_AMAP_JS_KEY as string | undefined
const amapSecurityCode = import.meta.env.VITE_AMAP_SECURITY_CODE as
  | string
  | undefined

const mapEl = ref<HTMLDivElement | null>(null)
const mapError = ref<string | null>(null)
let map: AMapMap | null = null
let shopMarker: AMapMarker | null = null
let meMarker: AMapMarker | null = null
let manualMarker: AMapMarker | null = null

const address1 = ref('')
const address2 = ref('')
const address3 = ref('')
const geocoding = ref(false)
const geocodeResult = ref<GeocodeResult | null>(null)
const geocodeError = ref<string | null>(null)

const locating = ref(false)
const current = ref<{ lat: number; lng: number; accuracy: number } | null>(null)
const locateError = ref<string | null>(null)

const manualLat = ref('')
const manualLng = ref('')
const manualPoint = ref<{ lat: number; lng: number } | null>(null)

const distance = computed(() => {
  if (!geocodeResult.value || !current.value) {
    return null
  }
  return distanceMeters(current.value, geocodeResult.value)
})

onMounted(async () => {
  if (!amapKey || !mapEl.value) {
    return
  }

  try {
    const AMap = await loadAmap(amapKey, amapSecurityCode)
    if (!mapEl.value) {
      return
    }
    map = new AMap.Map(mapEl.value, {
      zoom: 11,
      center: [116.397428, 39.90923],
    })
    renderMarkers()
  } catch {
    mapError.value = t('locationTest.mapLoadFailed')
  }
})

onUnmounted(() => {
  map?.destroy()
  map = null
})

function renderMarkers(): void {
  if (!map || !window.AMap) {
    return
  }

  const AMap = window.AMap

  if (shopMarker) {
    map.remove(shopMarker)
    shopMarker = null
  }
  if (meMarker) {
    map.remove(meMarker)
    meMarker = null
  }
  if (manualMarker) {
    map.remove(manualMarker)
    manualMarker = null
  }

  const overlays: AMapMarker[] = []

  if (geocodeResult.value) {
    shopMarker = new AMap.Marker({
      position: [geocodeResult.value.lng, geocodeResult.value.lat],
      title: t('locationTest.mapShopMarker'),
      label: { content: t('locationTest.mapShopMarker'), direction: 'top' },
    })
    overlays.push(shopMarker)
  }

  if (current.value) {
    meMarker = new AMap.Marker({
      position: [current.value.lng, current.value.lat],
      title: t('locationTest.mapMeMarker'),
      label: { content: t('locationTest.mapMeMarker'), direction: 'top' },
    })
    overlays.push(meMarker)
  }

  if (manualPoint.value) {
    manualMarker = new AMap.Marker({
      position: [manualPoint.value.lng, manualPoint.value.lat],
      title: t('locationTest.mapManualMarker'),
      label: { content: t('locationTest.mapManualMarker'), direction: 'top' },
    })
    overlays.push(manualMarker)
  }

  if (overlays.length > 0) {
    map.add(overlays)
    map.setFitView(overlays, false, [40, 40, 40, 40])
  }
}

watch([geocodeResult, current, manualPoint], renderMarkers)

async function geocode(): Promise<void> {
  if (!address1.value.trim()) {
    ElMessage.warning(t('locationTest.addressRequired'))
    return
  }

  geocoding.value = true
  geocodeError.value = null
  geocodeResult.value = null

  try {
    geocodeResult.value = await geocodeApi.geocode({
      address1: address1.value,
      address2: address2.value || undefined,
      address3: address3.value || undefined,
    })
  } catch {
    geocodeError.value = t('locationTest.geocodeFailed')
  } finally {
    geocoding.value = false
  }
}

function locate(): void {
  if (!navigator.geolocation) {
    locateError.value = t('locationTest.geolocationUnsupported')
    return
  }

  locating.value = true
  locateError.value = null
  current.value = null

  navigator.geolocation.getCurrentPosition(
    (position) => {
      current.value = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy,
      }
      locating.value = false
    },
    (error) => {
      // 浏览器实例上不一定有 PERMISSION_DENIED 常量，按标准错误码判断
      switch (error.code) {
        case 1:
          locateError.value = t('locationTest.permissionDenied')
          break
        case 2:
          locateError.value = t('locationTest.positionUnavailable')
          break
        case 3:
          locateError.value = t('locationTest.locateTimeout')
          break
        default:
          locateError.value = t('locationTest.locateFailed')
      }
      locating.value = false
    },
    { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
  )
}

/** 手输经纬度（GCJ-02，与高德底图一致），在地图上标出 */
function locateManual(): void {
  const lat = Number.parseFloat(manualLat.value.trim())
  const lng = Number.parseFloat(manualLng.value.trim())

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    ElMessage.warning(t('locationTest.manualInvalid'))
    return
  }

  manualPoint.value = { lat, lng }
}
</script>

<template>
  <div class="location-test">
    <div class="location-test__main">
    <el-card class="location-test__card">
      <h2 class="location-test__title">{{ t('locationTest.title') }}</h2>
      <p class="location-test__subtitle">{{ t('locationTest.subtitle') }}</p>

      <el-form label-position="top" @submit.prevent="geocode">
        <el-form-item :label="t('locationTest.address1')">
          <el-input
            v-model="address1"
            data-testid="address1"
            :placeholder="t('locationTest.address1Placeholder')"
            clearable
          />
        </el-form-item>
        <el-form-item :label="t('locationTest.address2')">
          <el-input
            v-model="address2"
            data-testid="address2"
            :placeholder="t('locationTest.address2Placeholder')"
            clearable
          />
        </el-form-item>
        <el-form-item :label="t('locationTest.address3')">
          <el-input
            v-model="address3"
            data-testid="address3"
            :placeholder="t('locationTest.address3Placeholder')"
            clearable
          />
        </el-form-item>
        <el-button
          type="primary"
          :loading="geocoding"
          data-testid="geocode"
          @click="geocode"
        >
          {{ geocoding ? t('locationTest.querying') : t('locationTest.query') }}
        </el-button>
      </el-form>

      <el-alert
        v-if="geocodeError"
        class="location-test__alert"
        :title="geocodeError"
        type="error"
        :closable="false"
        data-testid="geocode-error"
      />

      <template v-if="geocodeResult">
        <h3 class="location-test__section">{{ t('locationTest.resultTitle') }}</h3>
        <el-descriptions :column="1" border data-testid="geocode-result">
          <el-descriptions-item :label="t('locationTest.address')">
            {{ geocodeResult.address }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('locationTest.lat')">
            <span data-testid="result-lat">{{ geocodeResult.lat }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('locationTest.lng')">
            <span data-testid="result-lng">{{ geocodeResult.lng }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="t('locationTest.level')">
            {{ geocodeResult.level ?? t('common.notSet') }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('locationTest.coordSystem')">
            {{ geocodeResult.coordSystem }}
          </el-descriptions-item>
        </el-descriptions>
      </template>

      <p v-else-if="!geocodeError" class="location-test__empty">
        {{ t('locationTest.noResult') }}
      </p>
    </el-card>

    <el-card class="location-test__card">
      <h3 class="location-test__section">{{ t('locationTest.mapTitle') }}</h3>
      <el-alert
        v-if="!amapKey"
        :title="t('locationTest.mapKeyMissing')"
        type="info"
        :closable="false"
        data-testid="map-key-missing"
      />
      <el-alert
        v-else-if="mapError"
        :title="mapError"
        type="error"
        :closable="false"
        data-testid="map-error"
      />
      <div
        v-show="amapKey"
        ref="mapEl"
        class="location-test__map"
        data-testid="map"
      />
      <p v-if="distance !== null" class="location-test__distance">
        {{ t('locationTest.distanceLabel') }}:
        <strong data-testid="distance">
          {{ t('locationTest.distanceValue', { meters: Math.round(distance) }) }}
        </strong>
      </p>
    </el-card>

    </div>

    <aside class="location-test__side">
    <el-card class="location-test__card">
      <h3 class="location-test__section">{{ t('locationTest.locateTitle') }}</h3>
      <el-button
        :loading="locating"
        data-testid="locate"
        @click="locate"
      >
        {{ locating ? t('locationTest.locating') : t('locationTest.locate') }}
      </el-button>
      <p class="location-test__hint">{{ t('locationTest.locateHint') }}</p>
      <p class="location-test__hint">{{ t('locationTest.locateDevHint') }}</p>

      <el-alert
        v-if="locateError"
        class="location-test__alert"
        :title="locateError"
        type="error"
        :closable="false"
        data-testid="locate-error"
      />

      <el-descriptions
        v-if="current"
        class="location-test__current"
        :column="1"
        border
        data-testid="current-location"
      >
        <el-descriptions-item :label="t('locationTest.currentLat')">
          <span data-testid="current-lat">{{ current.lat }}</span>
        </el-descriptions-item>
        <el-descriptions-item :label="t('locationTest.currentLng')">
          <span data-testid="current-lng">{{ current.lng }}</span>
        </el-descriptions-item>
        <el-descriptions-item :label="t('locationTest.accuracy')">
          {{ current.accuracy }}
        </el-descriptions-item>
      </el-descriptions>

      <p class="location-test__hint">{{ t('locationTest.browserOnly') }}</p>
    </el-card>

    <el-card class="location-test__card">
      <h3 class="location-test__section">{{ t('locationTest.manualTitle') }}</h3>
      <el-form label-position="top" @submit.prevent="locateManual">
        <el-form-item :label="t('locationTest.lat')">
          <el-input
            v-model="manualLat"
            data-testid="manual-lat"
            placeholder="22.5431"
            clearable
          />
        </el-form-item>
        <el-form-item :label="t('locationTest.lng')">
          <el-input
            v-model="manualLng"
            data-testid="manual-lng"
            placeholder="114.0579"
            clearable
          />
        </el-form-item>
        <el-button data-testid="manual-locate" @click="locateManual">
          {{ t('locationTest.manualLocate') }}
        </el-button>
      </el-form>
      <p class="location-test__hint">{{ t('locationTest.manualHint') }}</p>

      <el-descriptions
        v-if="manualPoint"
        class="location-test__current"
        :column="1"
        border
        data-testid="manual-point"
      >
        <el-descriptions-item :label="t('locationTest.currentLat')">
          <span data-testid="manual-point-lat">{{ manualPoint.lat }}</span>
        </el-descriptions-item>
        <el-descriptions-item :label="t('locationTest.currentLng')">
          <span data-testid="manual-point-lng">{{ manualPoint.lng }}</span>
        </el-descriptions-item>
      </el-descriptions>
    </el-card>
    </aside>
  </div>
</template>

<style scoped>
.location-test {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
  gap: 16px;
  align-items: start;
}

.location-test__main,
.location-test__side {
  display: grid;
  gap: 16px;
  min-width: 0;
}

@media (max-width: 960px) {
  .location-test {
    grid-template-columns: 1fr;
  }
}

.location-test__card {
  border-radius: 12px;
}

.location-test__title {
  margin: 0 0 4px;
  font-size: 18px;
}

.location-test__subtitle,
.location-test__hint,
.location-test__empty {
  margin: 0 0 16px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.location-test__section {
  margin: 20px 0 12px;
  font-size: 15px;
}

.location-test__alert {
  margin-top: 12px;
}

.location-test__current {
  margin-top: 16px;
}

.location-test__map {
  width: 100%;
  height: 320px;
  margin-top: 12px;
  border-radius: 8px;
  overflow: hidden;
}

.location-test__distance {
  margin: 12px 0 0;
  color: var(--el-text-color-regular);
}
</style>
