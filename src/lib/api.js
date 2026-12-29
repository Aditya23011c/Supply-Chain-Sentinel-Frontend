// Resolves backend API URLs for both Vercel production (VITE_API_URL) and local Vite proxy (empty).
export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export function apiUrl(path) {
  if (!path) return API_BASE
  if (/^https?:\/\//i.test(path)) return path
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}
