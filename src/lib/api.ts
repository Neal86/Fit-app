import type { AppState, Workout } from '../types'

/**
 * API origin. The web build uses the same origin. Native (Capacitor) builds set
 * VITE_API_BASE to the deployed server, e.g. https://fitflow.example.com
 */
export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''

const AUTH_KEY = 'fitflow-auth'
export type Session = { token: string; email: string }

export function loadSession(): Session | undefined {
  try { const raw = localStorage.getItem(AUTH_KEY); return raw ? (JSON.parse(raw) as Session) : undefined } catch { return undefined }
}
export function saveSession(session: Session | undefined) {
  try { if (session) localStorage.setItem(AUTH_KEY, JSON.stringify(session)); else localStorage.removeItem(AUTH_KEY) } catch { /* ignore */ }
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) { super(message) }
}

async function request<T>(path: string, init: RequestInit & { token?: string; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 20000)
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (init.body) headers['Content-Type'] = 'application/json'
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  try {
    const res = await fetch(`${API_BASE}${path}`, { ...init, headers, signal: controller.signal })
    const text = await res.text()
    let body: unknown
    try { body = text ? JSON.parse(text) : undefined } catch { body = text }
    if (!res.ok) {
      const message = (body && typeof body === 'object' && 'error' in body ? String((body as { error: unknown }).error) : '') || `Request failed (${res.status})`
      throw new ApiError(res.status, message, body)
    }
    return body as T
  } catch (err) {
    if (err instanceof ApiError) throw err
    if ((err as Error).name === 'AbortError') throw new ApiError(0, 'The server took too long to respond.')
    throw new ApiError(0, 'Could not reach the server. Check your connection.')
  } finally {
    clearTimeout(timer)
  }
}

export const api = {
  register: (email: string, password: string) => request<{ token: string; email: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string) => request<{ token: string; email: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: (token: string) => request<{ ok: true }>('/api/auth/logout', { method: 'POST', token }),
  deleteAccount: (token: string, password: string) => request<{ ok: true }>('/api/account', { method: 'DELETE', token, body: JSON.stringify({ password }) }),
  getState: (token: string) => request<{ state: AppState | null; version: number }>('/api/state', { token }),
  putState: (token: string, state: AppState, baseVersion: number) => request<{ version: number }>('/api/state', { method: 'PUT', token, body: JSON.stringify({ state, baseVersion }), timeoutMs: 30000 }),
  aiStatus: () => request<{ enabled: boolean; vision: boolean }>('/api/ai/status', { timeoutMs: 8000 }),
  aiPlan: (token: string, context: unknown, request_: string) => request<{ workouts: Workout[]; summary?: string }>('/api/ai/plan', { method: 'POST', token, body: JSON.stringify({ context, request: request_ }), timeoutMs: 90000 }),
  aiFood: (token: string, input: { text?: string; image?: string }) => request<{ items: AiFoodItem[] }>('/api/ai/food', { method: 'POST', token, body: JSON.stringify(input), timeoutMs: 90000 }),
  aiCoach: (token: string, context: unknown, messages: { role: string; content: string }[]) => request<{ reply: string }>('/api/ai/coach', { method: 'POST', token, body: JSON.stringify({ context, messages }), timeoutMs: 90000 }),
  barcode: (code: string) => request<{ product: BarcodeProduct }>(`/api/food/barcode/${encodeURIComponent(code)}`, { timeoutMs: 15000 }),
}

export type AiFoodItem = { name: string; grams?: number; kcal: number; protein: number; carbs: number; fat: number }
export type BarcodeProduct = { code: string; name: string; brand?: string; servingGrams?: number; per100: { kcal: number; protein: number; carbs: number; fat: number } }
