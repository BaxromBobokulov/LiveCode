import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tourSteps } from '../features/playground/tourSteps'
import * as analytics from '../lib/analytics'
import { shouldAutoStart, TOUR_STEP_COUNT, useTourStore } from './tourStore'

/** A localStorage stand-in holding `entries`. */
function fakeStorage(entries: Record<string, string> = {}) {
  const saved = new Map(Object.entries(entries))
  return {
    saved,
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  }
}

describe('shouldAutoStart', () => {
  it('starts on / in a browser new to LiveCode, and marks it pending', () => {
    const storage = fakeStorage({ 'livecode.theme': 'dark' }) // a changed preference alone doesn't count as use
    expect(shouldAutoStart(storage, '/')).toBe(true)
    expect(storage.saved.get('livecode.tourPending')).toBe('1')
  })

  it("doesn't start on a deep link, but keeps the browser eligible for its first /", () => {
    const storage = fakeStorage()
    expect(shouldAutoStart(storage, '/problems/discount')).toBe(false)
    expect(storage.saved.get('livecode.tourPending')).toBe('1')
    // The deep link saved the open problem; the pending mark still lets the next load of / show the tour.
    storage.setItem('livecode.problemId', 'discount')
    expect(shouldAutoStart(storage, '/')).toBe(true)
  })

  it('never starts once the tour was seen', () => {
    expect(shouldAutoStart(fakeStorage({ 'livecode.tourSeen': '1' }), '/')).toBe(false)
    expect(shouldAutoStart(fakeStorage({ 'livecode.tourSeen': '1', 'livecode.tourPending': '1' }), '/')).toBe(false)
  })

  it('never starts for a student who used LiveCode before the tour existed', () => {
    for (const key of ['livecode.code', 'livecode.problemId', 'livecode.exampleId']) {
      const storage = fakeStorage({ [key]: 'x' })
      expect(shouldAutoStart(storage, '/')).toBe(false)
      expect(storage.saved.has('livecode.tourPending')).toBe(false)
    }
  })

  it("never starts when localStorage can't be used, so it can't show on every visit", () => {
    expect(shouldAutoStart(null, '/')).toBe(false)
    const blocked = {
      ...fakeStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(shouldAutoStart(blocked, '/')).toBe(false)
  })
})

describe('tourStore', () => {
  const store = useTourStore
  let track: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    store.setState({ step: null, trigger: 'auto', autoStartPending: true })
    track = vi.spyOn(analytics, 'track').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('has one step per entry in tourSteps', () => {
    expect(tourSteps).toHaveLength(TOUR_STEP_COUNT)
  })

  it('opens at the first step and ignores a second start while open', () => {
    store.getState().start('learn')
    store.getState().next()
    store.getState().start('auto')
    expect(store.getState()).toMatchObject({ step: 1, trigger: 'learn', autoStartPending: false })
  })

  it('moves between the first and last step, never past them', () => {
    store.getState().start('auto')
    store.getState().back()
    expect(store.getState().step).toBe(0)
    for (let i = 0; i < TOUR_STEP_COUNT + 2; i++) store.getState().next()
    expect(store.getState().step).toBe(TOUR_STEP_COUNT - 1)
  })

  it('sends one tour_ended when it closes, with the step it ended on', () => {
    store.getState().start('auto')
    store.getState().next()
    store.getState().end(false)
    store.getState().end(false) // already closed: nothing more is sent
    expect(store.getState().step).toBeNull()
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('tour_ended', { completed: false, step: 2, trigger: 'auto' })
  })

  it('saves the seen mark and drops the pending one', () => {
    const storage = fakeStorage({ 'livecode.tourPending': '1' })
    vi.stubGlobal('localStorage', storage)
    store.getState().markSeen()
    expect(storage.saved.get('livecode.tourSeen')).toBe('1')
    expect(storage.saved.has('livecode.tourPending')).toBe(false)
  })
})
