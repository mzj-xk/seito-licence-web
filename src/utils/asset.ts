const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const API_ORIGIN = new URL(API_BASE_URL, window.location.origin).origin

/**
 * 后端返回的资源路径是相对的（如 /static/seed/parts/x.svg、/uploads/x.png），
 * 前端与后端不同源时需要补上 API 的 origin。
 */
export function assetUrl(path: string | null): string | null {
  if (!path) {
    return null
  }

  if (/^https?:\/\//i.test(path)) {
    return path
  }

  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`
}
