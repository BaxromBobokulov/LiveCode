// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { translations } from '../../i18n/translations'
import { useBadgesStore } from '../../store/badgesStore'
import { usePlaygroundStore } from '../../store/playgroundStore'
import { useSettingsStore } from '../../store/settingsStore'
import ResumeCard from './ResumeCard'

// The "Continue" card on the free form Playground (AC-6d in docs/specs/0002-url-routing-sections-items.md).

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

function renderCard() {
  render(createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(ResumeCard), createElement(Where)))
}

const en = translations.en
const continueButton = () => screen.queryByRole('button', { name: `${en['resume.continue']} →` })

beforeEach(() => {
  usePlaygroundStore.setState(usePlaygroundStore.getInitialState(), true)
  useBadgesStore.setState({ unlocked: [], passDays: [], passedProblems: [] })
  act(() => useSettingsStore.setState({ locale: 'en' }))
  localStorage.clear()
})

afterEach(cleanup)

describe('ResumeCard', () => {
  it('shows nothing when no problem was opened', () => {
    renderCard()
    expect(continueButton()).toBeNull()
  })

  it('offers the last opened problem while it is not solved, and Continue opens its URL', () => {
    usePlaygroundStore.setState({ lastProblemId: 'discount' })
    renderCard()

    expect(screen.getByText(/You were working on/).textContent).toContain('Discount')
    fireEvent.click(continueButton()!)
    expect(pathname).toBe('/problems/discount')
  })

  it('shows nothing for a problem the student has already solved', () => {
    usePlaygroundStore.setState({ lastProblemId: 'discount' })
    useBadgesStore.setState({ passedProblems: ['discount'] })
    renderCard()

    expect(continueButton()).toBeNull()
  })

  it('closes, and stays closed for that problem', () => {
    usePlaygroundStore.setState({ lastProblemId: 'discount' })
    renderCard()

    fireEvent.click(screen.getByRole('button', { name: en['resume.close'] }))

    expect(continueButton()).toBeNull()
    expect(localStorage.getItem('livecode.resumeDismissed')).toBe('discount')
  })

  it('comes back for a different problem after closing it for another', () => {
    usePlaygroundStore.setState({ lastProblemId: 'absoluteValue', resumeDismissedId: 'discount' })
    renderCard()

    expect(continueButton()).not.toBeNull()
  })
})
