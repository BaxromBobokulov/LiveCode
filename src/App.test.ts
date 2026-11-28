// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { MemoryRouter, useLocation, useNavigate, type NavigateFunction } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { translations } from './i18n/translations'
import { usePlaygroundStore } from './store/playgroundStore'
import { useSettingsStore } from './store/settingsStore'
import { useTourStore } from './store/tourStore'

// App ends the onboarding tour when the route leaves the Playground (AC-16 in
// docs/specs/0003-first-visit-onboarding-tour.md) and marks the Problems tab for its last step (AC-2).

vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
})

const track = vi.hoisted(() => vi.fn())
vi.mock('./lib/analytics', () => ({ track, initAnalytics: () => Promise.resolve() }))

// The sections themselves aren't what these tests are about, and the Playground would pull in CodeMirror.
vi.mock('./features/playground/PlaygroundScreen', () => ({ default: () => null }))
vi.mock('./features/examples/ExamplesScreen', () => ({ default: () => null }))
vi.mock('./features/problems/ProblemsScreen', () => ({ default: () => null }))
vi.mock('./features/learn/LearnScreen', () => ({ default: () => null }))

let navigate: NavigateFunction
let pathname = ''

function Nav() {
  const location = useLocation()
  const nav = useNavigate()
  useEffect(() => {
    navigate = nav
    pathname = location.pathname
  })
  return null
}

function renderAt(path: string) {
  render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(App), createElement(Nav)))
}

async function go(to: string) {
  await act(async () => {
    await navigate(to)
  })
}

const tour = useTourStore
const openTour = (trigger: 'auto' | 'learn' = 'auto') => act(() => tour.getState().start(trigger))

beforeEach(() => {
  usePlaygroundStore.setState(usePlaygroundStore.getInitialState(), true)
  act(() => useSettingsStore.setState({ locale: 'en' }))
  act(() => tour.setState({ step: null, trigger: 'auto', autoStartPending: false }))
  track.mockClear()
})

afterEach(cleanup)

describe('ending the tour on leaving the Playground (AC-16)', () => {
  it('ends it as skipped when a tab leaves the Playground', async () => {
    renderAt('/')
    openTour()
    act(() => tour.getState().next())

    fireEvent.click(screen.getByRole('link', { name: translations.en['nav.examples'] }), { button: 0 })
    await act(async () => {})

    expect(pathname).toBe('/examples')
    expect(tour.getState().step).toBeNull()
    expect(track).toHaveBeenCalledWith('tour_ended', { completed: false, step: 2, trigger: 'auto' })
  })

  it('ends it when another item opens in the Playground', async () => {
    renderAt('/examples/sum')
    openTour()

    await go('/examples/max')

    expect(tour.getState().step).toBeNull()
  })

  it("keeps it open for the Learn button's own jump into the Playground", async () => {
    renderAt('/learn')

    // What the Learn button does: navigate, then start the tour before the Playground has rendered.
    await act(async () => {
      await navigate('/examples/sum')
      tour.getState().start('learn')
    })

    expect(tour.getState()).toMatchObject({ step: 0, trigger: 'learn' })
    expect(track).not.toHaveBeenCalled()
  })

  it('stops a pending first visit tour from starting later when the student leaves first (AC-6)', async () => {
    renderAt('/')
    act(() => tour.setState({ autoStartPending: true }))

    await go('/problems')

    expect(tour.getState().autoStartPending).toBe(false)
  })
})

describe('the Problems tab', () => {
  it('is marked for the last tour step (AC-2)', () => {
    renderAt('/')

    const tab = document.querySelector('[data-tour="problemsTab"]')
    expect(tab?.getAttribute('href')).toBe('/problems')
    expect(tab?.textContent).toBe(translations.en['nav.problems'])
  })
})
