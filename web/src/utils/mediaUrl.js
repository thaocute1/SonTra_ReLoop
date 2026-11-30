const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '')

/**
 * Resolve a relative media path (e.g. `/media/vendor_logos/abc.png`) against the backend origin.
 */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`
  return `${API_ORIGIN}/${trimmed}`
}
