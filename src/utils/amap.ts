/** 高德 JS API 2.0 的最小类型，避免为几个方法引入额外类型包 */
export interface AMapMarker {
  setPosition(position: [number, number]): void
  setMap(map: AMapMap | null): void
}

export interface AMapMap {
  add(overlay: AMapMarker | AMapMarker[]): void
  remove(overlay: AMapMarker | AMapMarker[]): void
  setFitView(
    overlays?: AMapMarker[],
    immediately?: boolean,
    avoid?: number[],
  ): void
  destroy(): void
}

export interface AMapNamespace {
  Map: new (
    container: HTMLElement,
    opts: { zoom?: number; center?: [number, number] },
  ) => AMapMap
  Marker: new (opts: {
    position: [number, number]
    title?: string
    label?: { content: string; direction?: string }
  }) => AMapMarker
}

declare global {
  interface Window {
    AMap?: AMapNamespace
    _AMapSecurityConfig?: { securityJsCode: string }
  }
}

const SCRIPT_ID = 'amap-jsapi'

let loading: Promise<AMapNamespace> | null = null

/** 动态加载高德 JS API；重复调用复用同一个 Promise */
export function loadAmap(
  key: string,
  securityCode?: string,
): Promise<AMapNamespace> {
  if (window.AMap) {
    return Promise.resolve(window.AMap)
  }

  if (loading) {
    return loading
  }

  if (securityCode) {
    window._AMapSecurityConfig = { securityJsCode: securityCode }
  }

  loading = new Promise<AMapNamespace>((resolve, reject) => {
    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.async = true
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(key)}`
    script.onload = () => {
      if (window.AMap) {
        resolve(window.AMap)
        return
      }
      loading = null
      reject(new Error('AMap loaded without namespace'))
    }
    script.onerror = () => {
      loading = null
      reject(new Error('AMap script failed to load'))
    }
    document.head.appendChild(script)
  })

  return loading
}
