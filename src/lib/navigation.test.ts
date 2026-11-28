// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { MemoryRouter, useLocation, useNavigationType } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Tabs from '../components/Tabs'
import { examples } from '../data/examples'
import { getProblem, problems } from '../data/problems'
import ExamplesScreen from '../features/examples/ExamplesScreen'
import ProblemPanel from '../features/problems/ProblemPanel'
import ProblemsScreen from '../features/problems/ProblemsScreen'
import { useBadgesStore } from '../store/badgesStore'
import { usePlaygroundStore } from '../store/playgroundStore'
import { useSettingsStore } from '../store/settingsStore'
import { examplePath, problemPath } from './routes'

// jsdom has no matchMedia; settingsStore reads it on import to pick the theme.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
})

// The pieces that move between URLs (AC-4, AC-5, AC-12 in docs/specs/0002-url-routing-sections-items.md):
// tabs, problem rows and example cards are real links; "Random problem" and "All problems" navigate.

const track = vi.hoisted(() => vi.fn())
vi.mock('./analytics', () => ({ track }))

// CodeMirror needs layout APIs jsdom doesn't have; the card previews aren't what these tests are about.
vi.mock('@uiw/react-codemirror', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@uiw/react-codemirror')>()),
  default: () => null,
}))

let where: { pathname: string; type: string }

function Where() {
  const location = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    where = { pathname: location.pathname, type }
  })
  return null
}

function renderAt(path: string, element: ReturnType<typeof createElement>) {
  return render(createElement(MemoryRouter, { initialEntries: [path] }, element, createElement(Where)))
}

const store = usePlaygroundStore

/** A plain left click, the way a browser sends it. react-router handles it in place. */
function click(element: Element) {
  fireEvent.click(element, { button: 0 })
}

beforeEach(() => {
  store.setState(store.getInitialState(), true)
  useBadgesStore.setState({ unlocked: [], passDays: [], passedProblems: [] })
  act(() => useSettingsStore.setState({ locale: 'en', collapsedTopics: [] }))
  track.mockClear()
})

afterEach(cleanup)

describe('Tabs', () => {
  const tabs = [
    { id: 'playground', label: 'Playground', to: '/problems/discount' },
    { id: 'examples', label: 'Examples', to: '/examples' },
    { id: 'problems', label: 'Problems', to: '/problems' },
    { id: 'learn', label: 'Learn', to: '/learn' },
  ]

  it('is a named navigation landmark of real links (AC-12)', () => {
    renderAt('/learn', createElement(Tabs, { tabs, value: 'learn', label: 'Sections' }))

    const nav = screen.getByRole('navigation', { name: 'Sections' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/problems/discount', '/examples', '/problems', '/learn'])
  })

  it('marks only the current tab with aria-current="page" (AC-3)', () => {
    renderAt('/learn', createElement(Tabs, { tabs, value: 'learn', label: 'Sections' }))

    expect(screen.getByRole('link', { name: 'Learn' })).toHaveProperty('ariaCurrent', 'page')
    for (const name of ['Playground', 'Examples', 'Problems']) {
      expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBeNull()
    }
  })

  it('pushes the tab\'s URL on a click (AC-4, AC-5)', () => {
    renderAt('/learn', createElement(Tabs, { tabs, value: 'learn', label: 'Sections' }))

    click(screen.getByRole('link', { name: 'Problems' }))

    expect(where).toEqual({ pathname: '/problems', type: 'PUSH' })
  })

  it('replaces instead of pushing when the tab is already the current URL (AC-5)', () => {
    renderAt('/learn', createElement(Tabs, { tabs, value: 'learn', label: 'Sections' }))

    click(screen.getByRole('link', { name: 'Learn' }))

    expect(where).toEqual({ pathname: '/learn', type: 'REPLACE' })
  })
})

describe('ProblemsScreen', () => {
  it('lists every problem as a link to its own URL (AC-1, AC-12)', () => {
    renderAt('/problems', createElement(ProblemsScreen))

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(hrefs.sort()).toEqual(problems.map((problem) => problemPath(problem.id)).sort())
  })

  it('goes to the problem\'s URL when its row is clicked, without loading it itself (AC-4)', () => {
    renderAt('/problems', createElement(ProblemsScreen))

    click(screen.getByRole('link', { name: /Discount/ }))

    expect(where).toEqual({ pathname: '/problems/discount', type: 'PUSH' })
    // useRouteSync loads it from the URL; the click alone leaves the store as it was.
    expect(store.getState().problemId).toBeNull()
  })

  it('opens a random problem and goes to its URL (AC-4)', () => {
    renderAt('/problems', createElement(ProblemsScreen))

    click(screen.getByRole('button', { name: 'Random problem' }))

    const picked = store.getState().problemId
    expect(picked).not.toBeNull()
    expect(where).toEqual({ pathname: problemPath(picked!), type: 'PUSH' })
  })
})

describe('ExamplesScreen', () => {
  it('shows every example as a link to its own URL (AC-1, AC-12)', () => {
    renderAt('/examples', createElement(ExamplesScreen))

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(hrefs).toEqual(examples.map((example) => examplePath(example.id)))
  })

  it('goes to the example\'s URL and counts the pick on a click (AC-4)', () => {
    renderAt('/examples', createElement(ExamplesScreen))

    click(screen.getByRole('link', { name: /Bubble Sort/ }))

    expect(where).toEqual({ pathname: '/examples/bubble-sort', type: 'PUSH' })
    expect(track).toHaveBeenCalledWith('example_opened', { exampleName: 'Bubble Sort' })
  })
})

describe('ProblemPanel', () => {
  it('"All problems" goes back to the problem list (AC-4)', () => {
    store.getState().loadProblem('discount')
    renderAt('/problems/discount', createElement(ProblemPanel, { problem: getProblem('discount')!, onRunWithInput: () => {} }))

    click(screen.getByRole('button', { name: /All problems/ }))

    expect(where).toEqual({ pathname: '/problems', type: 'PUSH' })
  })
})
