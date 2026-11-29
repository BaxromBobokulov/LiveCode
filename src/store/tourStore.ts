import { create } from 'zustand'
import { track } from '../lib/analytics'

// The first visit tour of the Playground (docs/specs/0003-first-visit-onboarding-tour.md). The steps
// themselves live with the overlay in src/features/playground/, so this startup code stays tiny.
export const TOUR_STEP_COUNT = 5
const SEEN_KEY = 'livecode.tourSeen'
const PENDING_KEY = 'livecode.tourPending'
/** Saved by the Playground on a visit that used it: any of these means the browser isn't new to LiveCode. */
const USED_KEYS = ['livecode.code', 'livecode.problemId', 'livecode.exampleId', 'livecode.playgroundCode']

export type TourTrigger = 'auto' | 'learn'

/** The bits of localStorage the eligibility rule needs, so tests can pass a fake one. */
type TourStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function safeStorage(): TourStorage | null {
  try {
    return localStorage
  } catch {
    return null
  }
}

/**
 * Decides, once per page load, whether the tour should start by itself:
 * - never once it has been seen;
 * - a browser new to LiveCode (nothing the Playground saves) is marked "pending" on its first load, whatever
 *   the URL, so a student who arrived by a shared problem link still gets the tour on their first visit to /;
 * - a browser that used LiveCode before the tour existed has no pending mark, so it is never interrupted;
 * - it only starts when this load began on / (a deep link is left alone);
 * - if localStorage can't be written, the "seen" mark couldn't be saved either, so it never starts by itself.
 */
export function shouldAutoStart(storage: TourStorage | null, pathname: string): boolean {
  if (storage === null) return false
  try {
    if (storage.getItem(SEEN_KEY) !== null) return false
    if (storage.getItem(PENDING_KEY) === null) {
      if (USED_KEYS.some((key) => storage.getItem(key) !== null)) return false
      storage.setItem(PENDING_KEY, '1')
    }
    return pathname === '/'
  } catch {
    return false
  }
}

type TourState = {
  /** The open step (0 to TOUR_STEP_COUNT - 1), or null while the tour is closed. */
  step: number | null
  /** What opened the tour, sent with tour_ended. */
  trigger: TourTrigger
  /** This page load should start the tour as soon as the Playground is on screen. */
  autoStartPending: boolean
  /** Opens the tour at its first step. Does nothing while it is already open (StrictMode runs effects twice). */
  start: (trigger: TourTrigger) => void
  next: () => void
  back: () => void
  /** Closes the tour: completed is true only for Got it on the last step. */
  end: (completed: boolean) => void
  /** Saves that the tour was seen; called once its card is on screen. */
  markSeen: () => void
  /** This page load left the Playground before the tour started: it won't start by itself any more. */
  cancelAutoStart: () => void
}

export const useTourStore = create<TourState>()((set, get) => ({
  step: null,
  trigger: 'auto',
  // Read here, at startup: App imports this store, so it runs before the Playground saves anything.
  autoStartPending: typeof window !== 'undefined' && shouldAutoStart(safeStorage(), window.location.pathname),

  start: (trigger) => {
    if (get().step !== null) return
    set({ step: 0, trigger, autoStartPending: false })
  },

  next: () => {
    const { step } = get()
    if (step !== null && step < TOUR_STEP_COUNT - 1) set({ step: step + 1 })
  },

  back: () => {
    const { step } = get()
    if (step !== null && step > 0) set({ step: step - 1 })
  },

  end: (completed) => {
    const { step, trigger } = get()
    if (step === null) return
    set({ step: null })
    track('tour_ended', { completed, step: step + 1, trigger })
  },

  cancelAutoStart: () => set({ autoStartPending: false }),

  markSeen: () => {
    const storage = safeStorage()
    try {
      storage?.setItem(SEEN_KEY, '1')
      storage?.removeItem(PENDING_KEY)
    } catch {
      // Not saved: the tour may start again on the next visit to /, which is harmless.
    }
  },
}))
