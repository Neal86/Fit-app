// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useMemo, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import type { AppState, Profile } from './types'

const OnboardingRef: { current: ComponentType | null } = { current: null }

beforeAll(async () => {
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia
  }
  const mod = await import('./pages/Onboarding')
  OnboardingRef.current = mod.default
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

function Harness({ initial, latest }: { initial: AppState; latest: { current: AppState } }) {
  const [state, setState] = useState(initial)
  const store = useMemo<Store>(() => ({
    state,
    update: (fn, _message) => {
      setState((prev) => {
        const next = fn(prev)
        latest.current = next
        return next
      })
    },
    replace: (next, _message) => {
      latest.current = next
      setState(next)
    },
    toast: '',
    notify: () => undefined,
    signIn: async () => undefined,
    signOut: async () => undefined,
    deleteAccount: async () => undefined,
    syncStatus: 'local',
    syncNow: async () => undefined,
    ai: { enabled: false, vision: false },
    isPro: false,
    showUpgrade: () => undefined,
    refreshAccount: async () => undefined,
    adoptSession: () => undefined,
  }), [state, latest])
  const Screen = OnboardingRef.current
  if (!Screen) throw new Error('Onboarding not loaded')
  return (
    <StoreContext.Provider value={store}>
      <MemoryRouter>
        <Screen />
      </MemoryRouter>
    </StoreContext.Provider>
  )
}

function setup({ state = {}, profile = {}, prefs = {} }: {
  state?: Partial<AppState>
  profile?: Partial<Profile>
  prefs?: Partial<AppState['preferences']>
} = {}) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    ...state,
    profile: { ...base.profile, ...profile },
    preferences: { ...base.preferences, ...prefs },
  }
  const latest = { current: initial }
  const view = render(<Harness initial={initial} latest={latest} />)
  return { latest, container: view.container }
}

const heading = (name: string) => screen.findByRole('heading', { name })
const primaryAction = () => document.querySelector<HTMLButtonElement>('.ob-actions .primary-button')

describe('goal-first onboarding', () => {
  it('starts on the goal step with privacy note and sign-in option', async () => {
    setup()
    expect(await heading('Your goal')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('Step 1 of 5')
    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(screen.queryByLabelText('First name')).toBeNull()
    expect(screen.getByRole('button', { name: 'I already have an account' })).toBeTruthy()
    expect(document.querySelector('.ob-privacy')?.textContent).toContain('Guest logs stay on this device.')
  })

  it('auto-advances after choosing a goal and keeps the goal on Back', async () => {
    setup()
    fireEvent.click(screen.getByRole('radio', { name: /Build muscle/ }))
    expect(await heading('About you')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('Step 2 of 5')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(await heading('Your goal')).toBeTruthy()
    expect(screen.getByRole('radio', { name: /Build muscle/ }).getAttribute('aria-checked')).toBe('true')
  })

  it('shows target weight and date only for Lose fat and Build muscle', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await heading('About you')).toBeTruthy()
    expect(screen.getByLabelText(/^Target weight/)).toBeTruthy()
    expect(screen.getByLabelText(/Target date/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await heading('Your goal')
    fireEvent.click(screen.getByRole('radio', { name: /Stay active/ }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'About you' })).toBeTruthy())
    expect(screen.queryByLabelText(/Target weight/)).toBeNull()
    expect(screen.queryByLabelText(/Target date/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await heading('Your goal')
    fireEvent.click(screen.getByRole('radio', { name: /Improve endurance/ }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'About you' })).toBeTruthy())
    expect(screen.queryByLabelText(/Target weight/)).toBeNull()
  })

  it('blocks Continue when the birth year is invalid', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await heading('About you')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Neal' } })
    const birth = screen.getByLabelText('Birth year')
    const year = new Date().getFullYear()
    const cont = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' })

    fireEvent.change(birth, { target: { value: String(year - 5) } })
    expect(cont().disabled).toBe(true)
    expect(screen.getByText('okifit is for people aged 13 and over.')).toBeTruthy()

    fireEvent.change(birth, { target: { value: String(year - 150) } })
    expect(cont().disabled).toBe(true)
    expect(screen.getByText(/Enter a birth year between/)).toBeTruthy()

    fireEvent.change(birth, { target: { value: String(year - 30) } })
    expect(cont().disabled).toBe(false)
  })

  it('keeps entered values when navigating back', async () => {
    setup({ profile: { name: 'Neal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('About you')
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Sam' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Training rhythm')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await heading('About you')
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Sam')
  })

  it('moves focus to the heading after a step change and announces the step', async () => {
    setup({ profile: { name: 'Neal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    const about = await heading('About you')
    await waitFor(() => expect(document.activeElement).toBe(about))
    expect(document.querySelector('.ob-live')?.textContent).toBe('Step 2 of 5')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    const rhythm = await heading('Training rhythm')
    await waitFor(() => expect(document.activeElement).toBe(rhythm))
    expect(document.querySelector('.ob-live')?.textContent).toBe('Step 3 of 5')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    const back = await screen.findByRole('heading', { name: 'About you' })
    await waitFor(() => expect(document.activeElement).toBe(back))
    expect(document.querySelector('.ob-live')?.textContent).toBe('Step 2 of 5')
  })

  it('lets step 4 be skipped while keeping the default activity level', async () => {
    setup({ profile: { name: 'Neal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('About you')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Training rhythm')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Daily activity and food')
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('Step 4 of 5')
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your plan is ready' })).toBeTruthy(), { timeout: 2500 })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await heading('Daily activity and food')
    expect(screen.getByRole('radio', { name: 'Lightly active' }).getAttribute('aria-checked')).toBe('true')
  })

  it('shows progress while generating, then calories and sessions in the plan preview', async () => {
    setup({ profile: { name: 'Neal', goal: 'Lose fat' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('About you')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Training rhythm')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Daily activity and food')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await heading('Building your weekly plan...')).toBeTruthy()
    expect(document.querySelector('.ob-generating-text')?.textContent).toMatch(/(Reading your training rhythm|Balancing calories and macros|Building your weekly plan)/)
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your plan is ready' })).toBeTruthy(), { timeout: 2500 })
    expect(screen.getByText('Daily calories')).toBeTruthy()
    expect(screen.getByText(/kcal/)).toBeTruthy()
    expect(screen.getByText(/sessions \/ week/)).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Weekly sessions' }).children.length).toBeGreaterThan(0)
  })

  it('skips the generating state under reduced motion and finishes onboarding', async () => {
    const { latest } = setup({ profile: { name: 'Neal', goal: 'Lose fat' }, prefs: { reducedMotion: true } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('About you')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Training rhythm')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await heading('Daily activity and food')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await heading('Your plan is ready')).toBeTruthy()
    expect(screen.queryByText('Building your weekly plan...')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Start training' }))
    await waitFor(() => expect(latest.current.profile.onboardingComplete).toBe(true))
    expect(latest.current.planSource).toBe('generated')
    expect(latest.current.workouts.length).toBeGreaterThan(0)
    expect(latest.current.profile.goal).toBe('Lose fat')
    expect(latest.current.weightHistory.length).toBe(1)
  })

  it('renders Chinese copy for the new steps', async () => {
    setup({ profile: { name: 'Neal' }, prefs: { language: 'zh', reducedMotion: true } })
    expect(document.querySelector('.ob-privacy')?.textContent).toContain('访客记录保存在本机')
    expect(document.querySelector('.ob-privacy')?.textContent).toContain('隐私政策')
    fireEvent.click(primaryAction()!)
    expect(await screen.findByRole('heading', { name: '关于你' })).toBeTruthy()
    fireEvent.click(primaryAction()!)
    expect(await screen.findByRole('heading', { name: '训练节奏' })).toBeTruthy()
    expect(screen.getByText('直接开始，稍后修改设置')).toBeTruthy()
    fireEvent.click(primaryAction()!)
    expect(await screen.findByRole('heading', { name: '日常活动与饮食' })).toBeTruthy()
    fireEvent.click(primaryAction()!)
    expect(await screen.findByRole('heading', { name: '计划已生成' })).toBeTruthy()
  })
})
