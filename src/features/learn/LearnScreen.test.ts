// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { translations } from '../../i18n/translations'
import { problemPath, examplePath } from '../../lib/routes'
import { usePlaygroundStore } from '../../store/playgroundStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useTourStore } from '../../store/tourStore'
import LearnScreen from './LearnScreen'

// The Learn screen's button that shows the onboarding tour again (AC-8 in docs/specs/0003-first-visit-onboarding-tour.md).

vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
})

vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))

let pathname = ''

function Where() {
  const location = useLocation()
  useEffect(() => {
    pathname = location.pathname
  })
  return null
}

function renderLearn() {
  render(createElement(MemoryRouter, { initialEntries: ['/learn'] }, createElement(LearnScreen), createElement(Where)))
}

const showTour = () => screen.getByRole('button', { name: translations.en['learn.showTour'] })

beforeEach(() => {
  usePlaygroundStore.setState(usePlaygroundStore.getInitialState(), true)
  act(() => useSettingsStore.setState({ locale: 'en' }))
  act(() => useTourStore.setState({ step: null, trigger: 'auto', autoStartPending: false }))
})

afterEach(cleanup)

describe('LearnScreen tour button (AC-8)', () => {
  it('opens the Playground on the loaded example and starts the tour from step 1', () => {
    renderLearn()

    fireEvent.click(showTour())

    expect(pathname).toBe(examplePath(usePlaygroundStore.getState().exampleId))
    expect(useTourStore.getState()).toMatchObject({ step: 0, trigger: 'learn' })
  })

  it('opens the Playground on the open problem when there is one', () => {
    usePlaygroundStore.getState().loadProblem('discount')
    renderLearn()

    fireEvent.click(showTour())

    expect(pathname).toBe(problemPath('discount'))
  })

  it('starts the tour even after it was seen', () => {
    localStorage.setItem('livecode.tourSeen', '1')
    renderLearn()

    fireEvent.click(showTour())

    expect(useTourStore.getState().step).toBe(0)
  })
})
