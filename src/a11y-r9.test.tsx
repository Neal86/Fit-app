// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { cleanup, render, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

vi.hoisted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    const matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })
    Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: matchMedia })
  }
  if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined
  }
})

import { MemoryRouter } from 'react-router-dom'
import Landing from './pages/Landing'
import Nutrition from './pages/Nutrition'
import Train from './pages/Train'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'

const originalFetch = globalThis.fetch

beforeAll(() => {
  globalThis.fetch = vi.fn((input: unknown) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : String((input as { url?: string }).url ?? '')
    const body = url.includes('/api/ai/status') ? { enabled: false, vision: false } : {}
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) })
  }) as unknown as typeof fetch
})

afterAll(() => {
  globalThis.fetch = originalFetch
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => cleanup())

function seed(language: 'en' | 'zh') {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function renderPage(page: ReactElement) {
  return render(
    <MemoryRouter>
      <StoreProvider>{page}</StoreProvider>
    </MemoryRouter>,
  )
}

function collectVisibleText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as Element
  if (el.getAttribute('aria-hidden') === 'true') return ''
  const inner = Array.from(el.childNodes).map(collectVisibleText).join('')
  return inner ? ` ${inner} ` : ''
}

function visibleText(el: Element): string {
  return Array.from(el.childNodes)
    .map(collectVisibleText)
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function expectNamesMatchVisibleText(page: string, requireLabelled = true) {
  const controls = Array.from(document.querySelectorAll<HTMLElement>('button, a'))
  let checked = 0
  for (const el of controls) {
    const aria = el.getAttribute('aria-label')
    if (!aria) continue
    const visible = visibleText(el)
    if (!visible) continue
    checked += 1
    expect(
      aria.toLowerCase(),
      `${page}: <${el.tagName.toLowerCase()} class="${el.className}"> aria-label "${aria}" must include visible text "${visible}"`,
    ).toContain(visible)
  }
  if (requireLabelled) expect(checked).toBeGreaterThan(0)
}

describe('a11y r9 label-in-name', () => {
  for (const language of ['en', 'zh'] as const) {
    it(`keeps accessible names aligned with visible text on Landing, Nutrition and Train (${language})`, async () => {
      seed(language)

      renderPage(<Landing />)
      expectNamesMatchVisibleText(`Landing (${language})`)
      cleanup()

      renderPage(<Nutrition />)
      await waitFor(() => expect(document.querySelector('.fv-hero')).toBeTruthy())
      expectNamesMatchVisibleText(`Nutrition (${language})`)
      cleanup()

      renderPage(<Train />)
      await waitFor(() => expect(document.querySelector('.dt-week-strip')).toBeTruthy())
      expectNamesMatchVisibleText(`Train (${language})`, false)
      const days = Array.from(document.querySelectorAll<HTMLButtonElement>('.dt-week-day'))
      expect(days.length).toBe(7)
      for (const d of days) {
        expect(d.getAttribute('aria-label')).toBeNull()
        expect(d.textContent?.trim().length).toBeGreaterThan(0)
      }
    })
  }
})
