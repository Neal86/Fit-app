import { pendingReferral, pendingCampaign } from './social'
import type { Workout, CoachAction } from '../types'
import type { PullResult, buildPush } from './sync'

/**
 * API origin. The web build uses the same origin. Native (Capacitor) builds set
 * VITE_API_BASE to the deployed server, e.g. https://okifit.okimonkey.com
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
  get code() { return this.body && typeof this.body === 'object' && 'code' in this.body ? String((this.body as { code: unknown }).code) : undefined }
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

export type SocialProfile = { nickname: string; optedIn: boolean; inviteCode: string; invited: number }
export type LeaderEntry = { nickname: string; days: number; rank: number; self: boolean }
export type SocialResult = SocialProfile & { leaderboard: { week: string; entries: LeaderEntry[]; mine: LeaderEntry | null } }
export type FamilyItem = { id: string; kind: 'shopping' | 'invite' | 'challenge'; text: string; date: string; done: boolean; canDelete: boolean; responses: number; mine: string[] }
export type FamilyBoard = { joined: boolean; items: FamilyItem[] }
export type ChallengeBoard = {today:string;items:{id:string;title:string;start:string;end:string;duration:number;code?:string;owner:boolean;status:'upcoming'|'active'|'ended';checked:boolean;entries:{nickname:string;days:number;rank:number;self:boolean}[]}[]}
export const api = {
  challenges: (token:string) => request<ChallengeBoard>('/api/challenges',{token}),
  changeChallenge: (token:string, action:Record<string,unknown>) => request<ChallengeBoard>('/api/challenges',{token,method:'POST',body:JSON.stringify(action)}),
  familyBoard: (token: string) => request<FamilyBoard>('/api/family/board', { token }),
  changeFamilyBoard: (token: string, action: Record<string, unknown>) => request<FamilyBoard>('/api/family/board', { token, method: 'POST', body: JSON.stringify(action) }),
  nativeConfig: () => request<{ enabled: boolean; iosKey: string; androidKey: string }>('/api/native-billing/config'),
  nativeSync: (token: string) => request<{ plan: Plan }>('/api/native-billing/sync', { method: 'POST', token, body: '{}' }),
  social: (token: string) => request<SocialResult>('/api/social', { token }),
  saveSocial: (token: string, nickname: string, optedIn: boolean) => request<SocialProfile>('/api/social', { method: 'PUT', token, body: JSON.stringify({ nickname, optedIn }) }),
  register: (email: string, password: string, lang?: string) => request<AuthResult>('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password, lang: lang ?? navigator.language, referral: pendingReferral(), campaign: pendingCampaign() }) }),
  login: (email: string, password: string) => request<AuthResult>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: (token: string) => request<{ id: string; email: string; verified: boolean; admin: boolean; mail: boolean; plan: Plan }>('/api/me', { token, timeoutMs: 8000 }),
  billingConfig: () => request<BillingConfig>('/api/billing/config', { timeoutMs: 8000 }),
  checkout: (token: string, plan: 'monthly' | 'yearly' | 'family') => request<{ url: string }>('/api/billing/checkout', { method: 'POST', token, body: JSON.stringify({ plan }) }),
  portal: (token: string) => request<{ url: string }>('/api/billing/portal', { method: 'POST', token, body: '{}' }),
  forgot: (email: string, lang: string) => request<{ ok: true; mail: boolean }>('/api/auth/forgot', { method: 'POST', body: JSON.stringify({ email, lang }) }),
  reset: (token: string, password: string) => request<AuthResult>('/api/auth/reset', { method: 'POST', body: JSON.stringify({ token, password }) }),
  verify: (token: string) => request<{ ok: true }>('/api/auth/verify', { method: 'POST', body: JSON.stringify({ token }) }),
  resendVerification: (token: string, lang: string) => request<{ ok: true; mail?: boolean; verified?: boolean }>('/api/auth/resend-verification', { method: 'POST', token, body: JSON.stringify({ lang }) }),
  logout: (token: string) => request<{ ok: true }>('/api/auth/logout', { method: 'POST', token }),
  deleteAccount: (token: string, password: string) => request<{ ok: true }>('/api/account', { method: 'DELETE', token, body: JSON.stringify({ password }) }),
  pull: (token: string, since: number) => request<PullResult>(`/api/sync?since=${since}`, { token, timeoutMs: 30000 }),
  push: (token: string, body: ReturnType<typeof buildPush>) => request<{ rev: number }>('/api/sync', { method: 'POST', token, body: JSON.stringify(body), timeoutMs: 30000 }),
  adminUsers: (token: string, q = '', offset = 0) => request<{items: AdminUser[]; total: number; offset: number}>(`/api/admin/users?q=${encodeURIComponent(q)}&offset=${offset}`, {token}),
  adminAccess: (token: string, id: string, suspended: boolean) => request('/api/admin/users/'+encodeURIComponent(id)+'/access', {token,method:'POST',body:JSON.stringify({suspended})}),
  adminLaunch: (token: string) => request<{checks:{name:string;configured:boolean}[];note:string}>('/api/admin/launch',{token}),
  adminStudio: (token: string) => request<{checkedAt:number;apps:StudioApp[]}>('/api/admin/studio',{token}),
  adminAudit: (token: string) => request<{items:{action:string;target_id:string;detail:string;ts:number}[]}>('/api/admin/audit',{token}),
  adminStats: (token: string) => request<AdminStats>('/api/admin/stats', { token }),
  aiStatus: () => request<{ enabled: boolean; vision: boolean }>('/api/ai/status', { timeoutMs: 8000 }),
  aiPlan: (token: string, context: unknown, request_: string, lang: string) => request<{ workouts: Workout[]; summary?: string }>('/api/ai/plan', { method: 'POST', token, body: JSON.stringify({ context, request: request_, lang }), timeoutMs: 90000 }),
  aiFood: (token: string, input: { text?: string; image?: string; lang: string }) => request<{ items: AiFoodItem[] }>('/api/ai/food', { method: 'POST', token, body: JSON.stringify(input), timeoutMs: 90000 }),
  aiLabel: (token: string, image: string, lang: string) => request<{ label: LabelReading }>('/api/ai/food', { method: 'POST', token, body: JSON.stringify({ mode: 'label', image, lang }), timeoutMs: 90000 }),
  aiCoach: (token: string, context: unknown, messages: { role: string; content: string }[]) => request<{ reply: string; actions?: CoachAction[] }>('/api/ai/coach', { method: 'POST', token, body: JSON.stringify({ context, messages }), timeoutMs: 90000 }),
  familyAdd: (token: string, email: string, lang: string) => request<{ members: string[] }>('/api/family', { method: 'POST', token, body: JSON.stringify({ email, lang }) }),
  familyRemove: (token: string, email: string) => request<{ members: string[] }>(`/api/family/${encodeURIComponent(email)}`, { method: 'DELETE', token }),
  barcodeContribute: (token: string, code: string, product: Omit<BarcodeProduct, 'code' | 'community'>) => request<{ product: BarcodeProduct }>(`/api/food/barcode/${encodeURIComponent(code)}`, { method: 'POST', token, body: JSON.stringify(product) }),
  barcode: (code: string) => request<{ product: BarcodeProduct }>(`/api/food/barcode/${encodeURIComponent(code)}`, { timeoutMs: 15000 }),
}

export type AiFoodItem = { name: string; grams?: number; kcal: number; protein: number; carbs: number; fat: number; confidence?: 'high' | 'medium' | 'low'; note?: string }
export type LabelReading = { name: string; brand: string; servingGrams?: number; per100: { kcal: number; protein: number; carbs: number; fat: number }; confidence: 'high' | 'medium' | 'low'; mismatch: boolean }
export type BarcodeProduct = { code: string; name: string; brand?: string; servingGrams?: number; per100: { kcal: number; protein: number; carbs: number; fat: number }; community?: boolean }

export type Plan = {
  pro: boolean
  status: string
  store?: string
  plan?: 'monthly' | 'yearly' | 'family'
  renews?: number
  /** Email of the family plan owner sharing Pro with this account. */
  familyOwner?: string
  /** Pro fair-use ceiling per 24 hours. */
  aiDailyLimit?: number
  /** Present for the owner of an active family plan. */
  family?: { members: string[]; max: number }
  cancelAtPeriodEnd: boolean
  trialAvailable: boolean
  canManage: boolean
  aiLimit?: number
  aiUsed?: number
}
export type Price = { amount: number; currency: string }
export type BillingConfig = { enabled: boolean; family?: boolean; familySize?: number; prices: { monthly: Price; yearly: Price; family?: Price }; trialDays: number; freeAiWeekly: number }

/** Format a Stripe amount (minor units) for display. */
export const formatPrice = (p: Price, locale?: string, divisor = 1) =>
  new Intl.NumberFormat(locale ?? 'en-US', { style: 'currency', currency: p.currency.toUpperCase(), currencyDisplay: 'narrowSymbol' }).format(p.amount / 100 / divisor)

export type AuthResult = { token: string; email: string; verified: boolean; admin: boolean }
export type AdminUser = {id:string;email:string;verified:number;email_confirmed_at:number;created_at:number;last_seen:number;sub_plan:string;sub_status:string;pro_until:number;suspended:number}
export type StudioApp = {id:string;name:string;url:string;status:string;metrics:{users:number;active30d:number;pro:number}|null;metricsError?:string}
export type AdminStats = {
  money: {since:number;currencies:{currency:string;gross:number;refunds:number;invoices:number}[];note:string}
  growth: {referrals:number;referredPayers:number;campaigns:{source:string;medium:string;campaign:string;signups:number;payers:number}[]}
  version: string
  users: { total: number; verified: number; new7d: number; active1d: number; active7d: number; active30d: number }
  records: number
  contributions?: number
  aiSpend?: { days: number; usd: number; calls: number; unpriced: boolean; models: { model: string; calls: number; input: number; output: number; usd?: number }[] }
  family?: number
  subscriptions: { pro: number; trialing: number; monthly: number; yearly: number; canceling: number; prices: BillingConfig['prices'] }
  billing: boolean
  events: { day: string; name: string; count: number }[]
  errors: { ts: number; message: string; stack?: string; url?: string; ua?: string; version?: string }[]
  backups: { name: string; size: number }[]
  ai: boolean
  mail: boolean
}
