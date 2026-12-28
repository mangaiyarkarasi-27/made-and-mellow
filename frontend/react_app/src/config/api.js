/**
 * Shared API configuration for MADE & MELLOW.
 *
 * VITE_API_BASE_URL may point to a cross-origin Railway backend
 * (e.g. https://<service>.up.railway.app/api) or stay unset for local
 * development, where the Vite dev server proxies /api and /media.
 */

const stripTrailingSlashes = (value) => value.replace(/\/+$/, '')

export const API_BASE_URL = stripTrailingSlashes(
  import.meta.env.VITE_API_BASE_URL || '/api'
)

export function getApiOrigin(baseUrl = API_BASE_URL) {
  if (!/^https?:\/\//i.test(baseUrl || '')) {
    return ''
  }

  try {
    return new URL(baseUrl).origin
  } catch {
    return ''
  }
}

export function apiUrl(path, baseUrl = API_BASE_URL) {
  const base = stripTrailingSlashes(baseUrl || '')
  const cleanPath = `/${String(path || '').replace(/^\/+/, '')}`

  // Avoid duplicating /api when a full API path is passed explicitly.
  if (base.endsWith('/api') && cleanPath.startsWith('/api/')) {
    return `${base}${cleanPath.slice(4)}`
  }

  return `${base}${cleanPath}`
}

export function resolveMediaUrl(url, baseUrl = API_BASE_URL) {
  if (!url || typeof url !== 'string') {
    return null
  }

  const value = url.trim()

  if (!value) {
    return null
  }

  // Already absolute (Railway-hosted media, Cloudinary) or inline data.
  if (/^(https?:)?\/\//i.test(value) || /^(data:|blob:)/i.test(value)) {
    return value
  }

  // Relative /media/... paths need the API origin when frontend and backend
  // are on different hosts. In local dev they stay relative for Vite's proxy.
  if (value.startsWith('/')) {
    const origin = getApiOrigin(baseUrl)

    if (origin) {
      return `${origin}${value}`
    }
  }

  return value
}
