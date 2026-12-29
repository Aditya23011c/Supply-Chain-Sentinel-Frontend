// Resolves backend API URLs:
// 1. VITE_API_URL from Vercel/env if set
// 2. Empty string on localhost/127.0.0.1 so Vite's /api proxy works in local dev
// 3. Deployed Render backend fallback for production hosts if VITE_API_URL wasn't injected
const DEFAULT_PROD_API = 'https://supply-chain-sentinel-backend.onrender.com'
const envUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

export const API_BASE = envUrl || (isLocalHost ? '' : DEFAULT_PROD_API)

export function apiUrl(path) {
  if (!path) return API_BASE
  if (/^https?:\/\//i.test(path)) return path
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}
