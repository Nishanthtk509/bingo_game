export const PLAYER_NAME_RE = /^[\p{L}\p{N} _.'-]{2,30}$/u
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const ROOM_CODE_RE = /^[A-Z0-9]{6}$/
export const CONTROL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

export const api = async (path, options = {}) => {
  const token = localStorage.getItem('bingoToken')
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}), ...(options.headers || {}) }, ...options })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || 'Something went wrong. Please try again.')
  return data
}
