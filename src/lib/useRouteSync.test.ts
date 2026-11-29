// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { MemoryRouter, useLocation, useNavigate, useNavigationType, type Location, type NavigateFunction } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getExample } from '../data/examples'
import { getProblem, problems } from '../data/problems'
import { useBadgesStore } from '../store/badgesStore'
import { usePlaygroundStore } from '../store/playgroundStore'
import { problemPath, type Route } from './routes'
import { useRouteSync } from './useRouteSync'

// Tests for the URL → store sync (docs/specs/0002-url-routing-sections-items.md).
// A tiny probe component runs the hook inside a MemoryRouter and exposes what the app would see.

const store = usePlaygroundStore

let seen: { route: Route; location: Location; navigationType: string; navigate: NavigateFunction }

function Probe() {
  const route = useRouteSync()
  const location = useLocation()
  const navigationType = useNavigationType()
  const navigate = useNavigate()
  // Runs after useRouteSync's own effects, so it records what the app settled on.
  useEffect(() => {
    seen = { route, location, navigationType, navigate }
  })
  return null
}

function renderAt(...entries: string[]) {
  render(createElement(MemoryRouter, { initialEntries: entries, initialIndex: entries.length - 1 }, createElement(Probe)))
}

async function go(to: string | number) {
  await act(async () => {
    if (typeof to === 'number') await seen.navigate(to)
    else await seen.navigate(to)
  })
}

const starterCode = (id: string) => (getProblem(id)!.starterCode ?? ['']).join('\n')

beforeEach(() => {
  store.setState(store.getInitialState(), true)
  useBadgesStore.setState({ unlocked: [], passDays: [], passedProblems: [] })
})

afterEach(cleanup)

describe('useRouteSync: opening items from the URL', () => {
  it('opens the problem a problem URL names, in the Playground (AC-2, AC-3)', () => {
    renderAt('/problems/discount')

    expect(seen.route).toEqual({ tab: 'playground', kind: 'problem', slug: 'discount' })
    expect(store.getState().problemId).toBe('discount')
    expect(store.getState().code).toBe(starterCode('discount'))
  })

  it('loads the example an example URL names, closing any open problem (AC-2)', () => {
    store.getState().loadProblem('discount')
    renderAt('/examples/bubble-sort')

    expect(seen.route).toEqual({ tab: 'playground', kind: 'example', slug: 'bubble-sort' })
    expect(store.getState().problemId).toBeNull()
    expect(store.getState().exampleId).toBe('bubbleSort')
    expect(store.getState().code).toBe(getExample('bubbleSort').code.join('\n'))
  })

  it('loads an example even when it is the one left in exampleId under an open problem (AC-2)', () => {
    store.getState().loadExample('sum')
    store.getState().loadProblem('discount') // exampleId is still 'sum'
    renderAt('/examples/sum')

    expect(store.getState().problemId).toBeNull()
    expect(store.getState().code).toBe(getExample('sum').code.join('\n'))
  })

  it('keeps the edited code, Check result and step when the URL names the item already open (AC-7, AC-8)', () => {
    store.getState().loadProblem('discount')
    store.getState().setCode('// my edit')
    store.getState().check()
    const checkResult = store.getState().checkResult
    renderAt('/problems/discount')

    expect(store.getState().code).toBe('// my edit')
    expect(store.getState().checkResult).toBe(checkResult)
  })

  it('keeps the code across a trip to another section and back (AC-8)', async () => {
    renderAt('/problems/discount')
    act(() => store.getState().setCode('// kept'))

    await go('/problems')
    await go('/problems/discount')

    expect(store.getState().code).toBe('// kept')
  })

  it('keeps the trace step when Back returns to the open example (AC-8)', async () => {
    renderAt('/examples/max')
    act(() => {
      store.getState().next()
      store.getState().next()
    })

    await go('/learn')
    await go(-1)

    expect(seen.location.pathname).toBe('/examples/max')
    expect(store.getState().stepIndex).toBe(2)
  })

  it('opens a different problem with its own starter code, replacing the editor (AC-7)', () => {
    store.getState().loadProblem('largerOfTwo')
    store.getState().setCode('// work on another problem')
    renderAt('/problems/discount')

    expect(store.getState().problemId).toBe('discount')
    expect(store.getState().code).toBe(starterCode('discount'))
  })

  it('leaves the store alone on a section URL', () => {
    store.getState().loadProblem('discount')
    store.getState().setCode('// untouched')
    renderAt('/problems')

    expect(seen.route).toEqual({ tab: 'problems', kind: null })
    expect(store.getState().problemId).toBe('discount')
    expect(store.getState().code).toBe('// untouched')
  })
})

describe('useRouteSync: fixups replace the URL (AC-5, AC-9)', () => {
  it('sends an unknown problem to the problem list with a replace', () => {
    renderAt('/problems/no-such-problem')

    expect(seen.location.pathname).toBe('/problems')
    expect(seen.navigationType).toBe('REPLACE')
  })

  it('sends an unknown example to the example list with a replace', () => {
    renderAt('/examples/nope')

    expect(seen.location.pathname).toBe('/examples')
    expect(seen.navigationType).toBe('REPLACE')
  })

  it('sends any other unknown path home with a replace', () => {
    renderAt('/some/random/path')

    expect(seen.location.pathname).toBe('/')
    expect(seen.navigationType).toBe('REPLACE')
  })

  it('tidies capitals and a trailing slash, and still opens the problem', () => {
    renderAt('/Problems/Larger-Of-Two/')

    expect(seen.location.pathname).toBe('/problems/larger-of-two')
    expect(seen.navigationType).toBe('REPLACE')
    expect(store.getState().problemId).toBe('largerOfTwo')
  })

  it('keeps the query and hash when tidying', () => {
    renderAt('/Learn/?from=telegram#top')

    expect(seen.location.pathname).toBe('/learn')
    expect(seen.location.search).toBe('?from=telegram')
    expect(seen.location.hash).toBe('#top')
  })

  it('does not change a URL that is already tidy', () => {
    renderAt('/problems/discount')

    expect(seen.location.pathname).toBe('/problems/discount')
    expect(seen.navigationType).toBe('POP')
  })
})

describe('useRouteSync: / is the free form Playground (AC-6b, AC-7b)', () => {
  it('stays on / with a saved problem, and shows the free form code, not the problem', () => {
    store.getState().loadProblem('discount')
    store.getState().setCode('// my discount attempt')
    renderAt('/')

    expect(seen.location.pathname).toBe('/')
    expect(seen.navigationType).toBe('POP')
    expect(store.getState().freeForm).toBe(true)
    expect(store.getState().problemId).toBeNull()
    expect(store.getState().code).not.toBe('// my discount attempt')
  })

  it('opens the free form Playground when / is reached from an open problem', async () => {
    renderAt('/problems/discount')
    store.getState().setCode('// my discount attempt')

    await go('/')

    expect(store.getState().freeForm).toBe(true)
    expect(store.getState().problemId).toBeNull()
    expect(store.getState().code).not.toBe('// my discount attempt')
  })

  it('keeps the free form code and the problem code apart', async () => {
    renderAt('/')
    store.getState().setCode('// free form')
    await go('/problems/discount')
    store.getState().setCode('// my discount attempt')

    await go('/')
    expect(store.getState().code).toBe('// free form')

    await go('/problems/discount')
    expect(store.getState().code).toBe('// my discount attempt')
  })

  it('stays on / when nothing was saved', () => {
    renderAt('/')

    expect(seen.location.pathname).toBe('/')
    expect(seen.route).toEqual({ tab: 'playground', kind: null })
  })

  it('stays on / when coming back to it later with Back', async () => {
    renderAt('/')
    await go('/examples/sum')
    await go(-1)

    expect(seen.location.pathname).toBe('/')
    expect(store.getState().freeForm).toBe(true)
  })

  it('loads the first example from its URL even though free form shows the same code', async () => {
    renderAt('/')
    await go('/examples/sum')

    expect(store.getState().freeForm).toBe(false)
    expect(store.getState().exampleId).toBe('sum')
  })
})

describe('useRouteSync: Auto Play (AC-15)', () => {
  it('stops Auto Play when the URL leaves the Playground', () => {
    store.setState({ isPlaying: true })
    renderAt('/learn')

    expect(store.getState().isPlaying).toBe(false)
  })

  it('leaves Auto Play running on a Playground URL', () => {
    store.getState().loadExample('sum')
    store.setState({ isPlaying: true })
    renderAt('/examples/sum')

    expect(store.getState().isPlaying).toBe(true)
  })
})

describe('useRouteSync: Random problem (AC-4)', () => {
  it('keeps "all problems solved" when going to the picked problem\'s URL', async () => {
    useBadgesStore.setState({ passedProblems: problems.map((problem) => problem.id) })
    renderAt('/problems')

    act(() => store.getState().loadRandomProblem())
    const picked = store.getState().problemId!
    await go(problemPath(picked))

    expect(seen.location.pathname).toBe(problemPath(picked))
    expect(store.getState().problemId).toBe(picked)
    expect(store.getState().allProblemsSolved).toBe(true)
  })
})
