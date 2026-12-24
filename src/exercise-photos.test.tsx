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

import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { ExerciseDetailSheet } from './components/exercise/ExerciseDetailSheet'
import { ExerciseDemo } from './components/exercise/ExerciseDemo'
import { ExerciseThumb } from './components/exercise/ExerciseThumb'
import { EXERCISE_PHOTOS } from './components/exercise/exercisePhotos'
import { ZH_EXPHOTOS } from './i18n/zh-exphotos'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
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

function seed(language: 'en' | 'zh' = 'en') {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  seed()
})

afterEach(() => {
  cleanup()
  Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: originalMatchMedia })
})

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

function wrap(children: ReactNode) {
  return render(
    <MemoryRouter>
      <StoreProvider>{children}</StoreProvider>
    </MemoryRouter>,
  )
}

const squat: Exercise = { id: 'back-squat', name: 'Back Squat', sets: 4, reps: '6-8', restSeconds: 90, category: 'Strength' }

describe('exercise photos (FIT-UX-17)', () => {
  it('has start and end photos for most library exercises and leaves a few to the SVG', () => {
    expect(Object.keys(EXERCISE_PHOTOS).length).toBeGreaterThanOrEqual(35)
    expect(EXERCISE_PHOTOS['back-squat']).toEqual(['/exercises/back-squat/0.jpg', '/exercises/back-squat/1.jpg'])
    expect(EXERCISE_PHOTOS['towel-row']).toBeUndefined()
  })

  it('renders two lazy crossfading photos with start and end alt text in the detail sheet', () => {
    wrap(<ExerciseDetailSheet exercise={squat} onClose={() => undefined} />)
    const dialog = screen.getByRole('dialog')
    const photos = Array.from(dialog.querySelectorAll<HTMLImageElement>('img.ev-photo'))
    expect(photos).toHaveLength(2)
    expect(photos[0]).toHaveAttribute('src', '/exercises/back-squat/0.jpg')
    expect(photos[0]).toHaveAttribute('alt', 'Back Squat - start position')
    expect(photos[1]).toHaveAttribute('src', '/exercises/back-squat/1.jpg')
    expect(photos[1]).toHaveAttribute('alt', 'Back Squat - end position')
    for (const img of photos) {
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('decoding', 'async')
      expect(img).toHaveAttribute('width', '850')
      expect(img).toHaveAttribute('height', '567')
    }
    expect(within(dialog).getByText('Photo: free-exercise-db (public domain)')).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Back Squat - start position' })).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Back Squat - end position' })).toBeInTheDocument()
    expect(dialog.querySelector('.ev-photo-frame')).toHaveAttribute('data-pose', 'loop')
  })

  it('falls back to the animated SVG demo for an id without photos', () => {
    const mystery: Exercise = { ...squat, id: 'mystery-move', name: 'Mystery Move' }
    wrap(<ExerciseDetailSheet exercise={mystery} onClose={() => undefined} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelectorAll('img.ev-photo')).toHaveLength(0)
    const svg = dialog.querySelector('svg.ev-demo-svg')
    expect(svg).not.toBeNull()
    expect(svg).not.toHaveClass('ev-demo-svg-fallback')
    expect(svg).toHaveAttribute('role', 'img')
    expect(svg).toHaveAttribute('aria-label', 'Mystery Move')
    expect(svg).toHaveAttribute('data-pose', 'loop')
    expect(dialog.querySelectorAll('.ed-pose')).toHaveLength(2)
    expect(within(dialog).queryByText('Photo: free-exercise-db (public domain)')).not.toBeInTheDocument()
  })

  it('toggles the paused class on the photo frame with the Pause/Play button', () => {
    wrap(<ExerciseDemo family="squat" group="legs" name="Back Squat" exerciseId="back-squat" />)
    const frame = document.querySelector('.ev-photo-frame') as HTMLElement
    expect(frame).not.toBeNull()
    expect(frame).not.toHaveClass('is-paused')
    const pause = screen.getByRole('button', { name: 'Pause demo' })
    expect(pause).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(pause)
    expect(frame).toHaveClass('is-paused')
    const play = screen.getByRole('button', { name: 'Play demo' })
    expect(play).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(play)
    expect(frame).not.toHaveClass('is-paused')
  })

  it('shows a static start photo and toggles to the end photo under reduced motion', () => {
    mockReducedMotion(true)
    wrap(<ExerciseDetailSheet exercise={squat} onClose={() => undefined} />)
    const dialog = screen.getByRole('dialog')
    const photos = Array.from(dialog.querySelectorAll<HTMLImageElement>('img.ev-photo'))
    expect(photos).toHaveLength(1)
    expect(photos[0]).toHaveAttribute('src', '/exercises/back-squat/0.jpg')
    expect(photos[0]).toHaveAttribute('alt', 'Back Squat - start position')
    expect(within(dialog).queryByRole('button', { name: 'Pause demo' })).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Step through demo' }))
    const stepped = dialog.querySelector<HTMLImageElement>('img.ev-photo')
    expect(stepped).toHaveAttribute('src', '/exercises/back-squat/1.jpg')
    expect(stepped).toHaveAttribute('alt', 'Back Squat - end position')
  })

  it('uses the start photo in ExerciseThumb when available and keeps the SVG otherwise', () => {
    wrap(
      <div>
        <ExerciseThumb id="back-squat" name="Back Squat" size="sm" />
        <ExerciseThumb id="towel-row" name="Doorframe Towel Row" size="sm" />
      </div>,
    )
    const withPhoto = document.querySelector('.ev-thumb--photo')
    expect(withPhoto).not.toBeNull()
    expect(withPhoto).toHaveAttribute('role', 'img')
    expect(withPhoto).toHaveAttribute('aria-label', 'Back Squat')
    const img = withPhoto ? withPhoto.querySelector('img.ev-thumb-img') : null
    expect(img).toHaveAttribute('src', '/exercises/back-squat/0.jpg')
    expect(img).toHaveAttribute('loading', 'lazy')
    const withoutPhoto = document.querySelector('.ev-thumb:not(.ev-thumb--photo)')
    expect(withoutPhoto).not.toBeNull()
    expect(withoutPhoto?.querySelector('img.ev-thumb-img')).toBeNull()
    expect(withoutPhoto?.querySelector('svg.ev-figure')).not.toBeNull()
  })

  it('translates the photo alt text and credit line in Chinese', () => {
    seed('zh')
    wrap(<ExerciseDetailSheet exercise={squat} onClose={() => undefined} />)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('img', { name: '杠铃深蹲 - 起始姿势' })).toBeInTheDocument()
    expect(within(dialog).getByText('图片：free-exercise-db（公有领域）')).toBeInTheDocument()
    expect(ZH_EXPHOTOS['Photo: free-exercise-db (public domain)']).toBeTruthy()
  })
})
