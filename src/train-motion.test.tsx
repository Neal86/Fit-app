// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

import { useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { ExerciseDemo } from './components/exercise/ExerciseDemo'
import { ExerciseDetailSheet } from './components/exercise/ExerciseDetailSheet'
import { EXERCISE_FAMILIES, muscleGroupFor } from './components/exercise/exerciseVisual'
import { COMMON_MISTAKES, SECONDARY_MUSCLES } from './components/exercise/demoData'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { ZH_TRAINMOTION } from './i18n/zh-trainmotion'
import type { Exercise } from './types'

const originalFetch = globalThis.fetch
const originalMatchMedia = window.matchMedia

beforeAll(() => {
  globalThis.fetch = vi.fn((input: unknown) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : String((input as { url?: string }).url ?? '')
    const body = url.includes('/api/ai/status') ? { enabled: false, vision: false } : {}
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) }) as unknown as typeof fetch
  }) as unknown as typeof fetch
})

afterAll(() => {
  globalThis.fetch = originalFetch
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
})

afterEach(() => {
  cleanup()
  Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: originalMatchMedia })
})

function wrap(children: ReactNode) {
  return render(
    <MemoryRouter>
      <StoreProvider>{children}</StoreProvider>
    </MemoryRouter>,
  )
}

function mockReducedMotion(matches: boolean) {
  const matchMedia = (query: string) => ({
    matches: matches && query.includes('reduce'),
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

const squat: Exercise = { id: 'back-squat', name: 'Back Squat', sets: 4, reps: '6-8', restSeconds: 90, category: 'Strength' }

describe('ExerciseDemo motion (FIT-UX-15)', () => {
  it('renders a demo for every movement family', () => {
    wrap(
      <div>
        {EXERCISE_FAMILIES.map((family) => (
          <ExerciseDemo
            key={family}
            family={family}
            group={muscleGroupFor('demo', family)}
            name={`Demo ${family}`}
            controls={false}
          />
        ))}
      </div>,
    )
    const demos = document.querySelectorAll('svg.ev-demo-svg')
    expect(demos).toHaveLength(EXERCISE_FAMILIES.length)
    for (const family of EXERCISE_FAMILIES) {
      const svg = document.querySelector(`svg.ev-demo-svg[data-family="${family}"]`)
      expect(svg).not.toBeNull()
      expect(svg?.getAttribute('role')).toBe('img')
      expect(svg?.getAttribute('data-pose')).toBe('loop')
      expect(svg?.querySelectorAll('.ed-pose').length).toBe(2)
    }
  })

  it('shows a looping play/pause control with aria-pressed', () => {
    wrap(<ExerciseDemo family="curl" group="arms" name="Dumbbell Curl" />)
    const toggle = screen.getByRole('button', { name: 'Pause demo' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(toggle)
    const play = screen.getByRole('button', { name: 'Play demo' })
    expect(play).toHaveAttribute('aria-pressed', 'false')
    expect(document.querySelector('svg.ev-demo-svg')).toHaveClass('is-paused')
  })

  it('renders the static end pose and a step button under reduced motion', () => {
    mockReducedMotion(true)
    wrap(<ExerciseDemo family="squat" group="legs" name="Back Squat" />)
    const svg = document.querySelector('svg.ev-demo-svg')
    expect(svg).toHaveClass('is-static')
    expect(svg?.getAttribute('data-pose')).toBe('end')
    expect(svg?.querySelectorAll('.ed-pose').length).toBe(1)
    expect(screen.queryByRole('button', { name: 'Pause demo' })).not.toBeInTheDocument()
    const step = screen.getByRole('button', { name: 'Step through demo' })
    fireEvent.click(step)
    expect(svg?.getAttribute('data-pose')).toBe('start')
    fireEvent.click(step)
    expect(svg?.getAttribute('data-pose')).toBe('end')
  })

  it('has two mistakes and secondary muscles for every family and zh strings for them', () => {
    for (const family of EXERCISE_FAMILIES) {
      expect(COMMON_MISTAKES[family]).toHaveLength(2)
      expect(SECONDARY_MUSCLES[family].length).toBeGreaterThan(0)
      for (const mistake of COMMON_MISTAKES[family]) {
        expect(ZH_TRAINMOTION[mistake]).toBeTruthy()
      }
    }
    for (const key of ['Pause demo', 'Play demo', 'Step through demo', 'Primary muscles', 'Secondary muscles', 'Common mistakes']) {
      expect(ZH_TRAINMOTION[key]).toBeTruthy()
    }
  })
})

describe('ExerciseDetailSheet motion and detail (FIT-UX-15)', () => {
  it('shows the demo, muscles, cues and common mistakes, and closes on Escape', () => {
    const onClose = vi.fn()
    wrap(<ExerciseDetailSheet exercise={squat} onClose={onClose} />)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Back Squat' })).toBeInTheDocument()

    const demo = dialog.querySelector('svg.ev-demo-svg')
    expect(demo).not.toBeNull()
    expect(demo?.getAttribute('aria-label')).toBe('Back Squat')
    expect(within(dialog).getByRole('button', { name: 'Pause demo' })).toHaveAttribute('aria-pressed', 'true')

    expect(within(dialog).getByText('Primary muscles')).toBeInTheDocument()
    expect(within(dialog).getByText('Secondary muscles')).toBeInTheDocument()
    expect(within(dialog).getByText('Form cues')).toBeInTheDocument()
    expect(dialog.querySelectorAll('.ev-cues li').length).toBeGreaterThanOrEqual(3)

    expect(within(dialog).getByText('Common mistakes')).toBeInTheDocument()
    const mistakes = dialog.querySelectorAll('.ev-mistakes li')
    expect(mistakes).toHaveLength(2)
    expect(within(dialog).getByText('Knees caving inward on the way up.')).toBeInTheDocument()
    expect(within(dialog).getByText('Heels lifting off the floor.')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('returns focus to the opener when closed', () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>Open guide</button>
          {open && <ExerciseDetailSheet exercise={squat} onClose={() => setOpen(false)} />}
        </div>
      )
    }
    wrap(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open guide' })
    opener.focus()
    fireEvent.click(opener)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(opener)
  })

  it('steps through the static demo under reduced motion', () => {
    mockReducedMotion(true)
    wrap(<ExerciseDetailSheet exercise={squat} onClose={() => undefined} />)
    const dialog = screen.getByRole('dialog')
    const svg = dialog.querySelector('svg.ev-demo-svg')
    expect(svg).toHaveClass('is-static')
    expect(svg?.getAttribute('data-pose')).toBe('end')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Step through demo' }))
    expect(svg?.getAttribute('data-pose')).toBe('start')
  })
})
