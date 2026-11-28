// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { translations, type TranslationKey } from '../../i18n/translations'
import { usePlaygroundStore } from '../../store/playgroundStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useTourStore } from '../../store/tourStore'
import PlaygroundScreen from './PlaygroundScreen'
import { tourSteps } from './tourSteps'

// The onboarding tour inside the real Playground (docs/specs/0003-first-visit-onboarding-tour.md).

// jsdom has no matchMedia (settingsStore and Framer Motion read it), ResizeObserver or scrollIntoView.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= () => {}
})

const track = vi.hoisted(() => vi.fn())
vi.mock('../../lib/analytics', () => ({ track }))

// CodeMirror needs layout APIs jsdom doesn't have; the editor's content isn't what these tests are about.
vi.mock('@uiw/react-codemirror', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@uiw/react-codemirror')>()),
  default: () => null,
}))

const en = (key: TranslationKey) => translations.en[key]
const tour = useTourStore

let navigate: NavigateFunction

/** Lets a test move the router, the way useRouteSync's redirect or a link does. */
function NavigateProbe() {
  const nav = useNavigate()
  useEffect(() => {
    navigate = nav
  })
  return null
}

/** Renders the Playground into a #root element, like index.html, so the tour can make the app inert. */
function renderPlayground(path = '/') {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
  render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(PlaygroundScreen), createElement(NavigateProbe)), {
    container: root,
  })
  return root
}

/** Opens the tour the way a first visit does: the Playground mounts with the auto start pending. */
function renderWithAutoStart() {
  act(() => tour.setState({ step: null, trigger: 'auto', autoStartPending: true }))
  return renderPlayground()
}

const dialog = () => screen.getByRole('dialog')
// Inside the card: the Execution panel behind it has its own Next button.
const button = (key: TranslationKey) => within(dialog()).getByRole('button', { name: en(key) })

beforeEach(() => {
  usePlaygroundStore.setState(usePlaygroundStore.getInitialState(), true)
  act(() => useSettingsStore.setState({ locale: 'en' }))
  localStorage.clear()
  track.mockClear()
})

afterEach(() => {
  cleanup()
  act(() => tour.setState({ step: null, autoStartPending: false }))
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('starting the tour', () => {
  it('opens at step 1 when the Playground mounts on a first visit (AC-1)', () => {
    renderWithAutoStart()

    expect(dialog()).toHaveProperty('textContent', expect.stringContaining('1 / 5'))
    expect(screen.getByRole('dialog', { name: en('tour.editor.title') })).toBeTruthy()
    expect(dialog().getAttribute('aria-modal')).toBe('true')
    expect(tour.getState().autoStartPending).toBe(false)
  })

  it('does not open when this page load is not a first visit to / (AC-6, AC-7)', () => {
    act(() => tour.setState({ step: null, autoStartPending: false }))
    renderPlayground()

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('saves that the tour was seen once its card is shown (AC-5)', () => {
    localStorage.setItem('livecode.tourPending', '1')
    renderWithAutoStart()

    expect(localStorage.getItem('livecode.tourSeen')).toBe('1')
    expect(localStorage.getItem('livecode.tourPending')).toBeNull()
  })

  it('pauses Auto Play when it opens (AC-9)', () => {
    usePlaygroundStore.setState({ isPlaying: true })
    renderWithAutoStart()

    expect(usePlaygroundStore.getState().isPlaying).toBe(false)
  })

  it('marks every Playground element the steps point at (AC-2)', () => {
    renderPlayground()

    // The Problems tab is in App's header, not the Playground: App.test.ts checks that one.
    for (const { target } of tourSteps.filter((step) => step.target !== 'problemsTab')) {
      expect(document.querySelector(`[data-tour="${target}"]`), target).not.toBeNull()
    }
    expect(document.querySelector('[data-tour="run"]')?.textContent).toBe(en('button.run'))
  })
})

describe('moving through the steps', () => {
  it('goes forward with Next and back with Back, which step 1 does not have (AC-2, AC-4)', () => {
    renderWithAutoStart()
    expect(within(dialog()).queryByRole('button', { name: en('tour.back') })).toBeNull()

    fireEvent.click(button('tour.next'))
    expect(screen.getByRole('dialog', { name: en('tour.run.title') })).toBeTruthy()
    expect(dialog().textContent).toContain('2 / 5')

    fireEvent.click(button('tour.back'))
    expect(screen.getByRole('dialog', { name: en('tour.editor.title') })).toBeTruthy()
  })

  it('shows the five steps in order, then Got it instead of Next on the last (AC-2, AC-4)', () => {
    renderWithAutoStart()
    const titles: string[] = []
    for (let i = 0; i < tourSteps.length; i++) {
      titles.push(within(dialog()).getByRole('heading', { level: 2 }).textContent ?? '')
      if (i < tourSteps.length - 1) fireEvent.click(button('tour.next'))
    }

    expect(titles).toEqual(tourSteps.map((step) => en(step.title)))
    expect(within(dialog()).queryByRole('button', { name: en('tour.next') })).toBeNull()
    expect(button('tour.done')).toBeTruthy()
  })

  it('finishes with Got it and reports a completed tour (AC-4, AC-15)', () => {
    renderWithAutoStart()
    for (let i = 0; i < tourSteps.length - 1; i++) fireEvent.click(button('tour.next'))

    fireEvent.click(button('tour.done'))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(track).toHaveBeenCalledWith('tour_ended', { completed: true, step: 5, trigger: 'auto' })
  })

  it('updates the card when the language changes while it is open (AC-13)', () => {
    renderWithAutoStart()

    act(() => useSettingsStore.setState({ locale: 'uz' }))

    expect(screen.getByRole('dialog', { name: translations.uz['tour.editor.title'] })).toBeTruthy()
    expect(within(dialog()).getByRole('button', { name: translations.uz['tour.skip'] })).toBeTruthy()
  })
})

describe('skipping', () => {
  it('closes at once with Skip and reports the step it was skipped on (AC-3, AC-15)', () => {
    renderWithAutoStart()
    fireEvent.click(button('tour.next'))

    fireEvent.click(button('tour.skip'))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('tour_ended', { completed: false, step: 2, trigger: 'auto' })
  })

  it('skips with Escape wherever focus is (AC-3)', () => {
    renderWithAutoStart()

    fireEvent.keyDown(document.body, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(track).toHaveBeenCalledWith('tour_ended', { completed: false, step: 1, trigger: 'auto' })
  })
})

describe('focus and the page behind', () => {
  it('makes the app inert while open and usable again after (AC-9)', () => {
    const root = renderWithAutoStart()
    expect(root.inert).toBe(true)

    fireEvent.click(button('tour.skip'))

    expect(root.inert).toBe(false)
  })

  it('puts focus on Next when a step opens (AC-9)', () => {
    renderWithAutoStart()
    expect(document.activeElement).toBe(button('tour.next'))

    fireEvent.click(button('tour.next'))
    expect(document.activeElement).toBe(button('tour.next'))
  })

  it('keeps Tab and Shift+Tab inside the card (AC-9)', () => {
    renderWithAutoStart()
    fireEvent.click(button('tour.next')) // step 2 has Skip, Back and Next
    const skip = button('tour.skip')
    const next = button('tour.next')

    next.focus()
    fireEvent.keyDown(next, { key: 'Tab' })
    expect(document.activeElement).toBe(skip)

    fireEvent.keyDown(skip, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(next)
  })

  it('gives focus back to the Run button after an auto start, where nothing had focus (AC-9)', () => {
    renderWithAutoStart()

    fireEvent.click(button('tour.skip'))

    expect(document.activeElement).toBe(document.querySelector('[data-tour="run"]'))
  })
})

describe('lighting up the element', () => {
  const hole = () => dialog().parentElement!.querySelector('[aria-hidden="true"]') as HTMLElement | null

  it('draws the lit area around the step element, 6px larger on each side (AC-2, AC-10)', () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const lit = this.getAttribute('data-tour') === 'editor'
      return DOMRect.fromRect(lit ? { x: 100, y: 50, width: 400, height: 300 } : { x: 0, y: 0, width: 0, height: 0 })
    })

    renderWithAutoStart()

    expect(hole()?.style).toMatchObject({ top: '44px', left: '94px', width: '412px', height: '312px' })
  })

  it('shows the card with no lit area when the step element has no size, and keeps working (AC-12)', () => {
    renderWithAutoStart() // jsdom lays nothing out, so every element measures 0 × 0

    expect(hole()).toBeNull()
    fireEvent.click(button('tour.next'))
    expect(dialog().textContent).toContain('2 / 5')
  })
})

describe('waiting for the saved item redirect (AC-1)', () => {
  it('does not start on / while the first load is about to be redirected to a saved item', () => {
    usePlaygroundStore.setState({ restoredFromSave: true })
    act(() => tour.setState({ step: null, trigger: 'auto', autoStartPending: true }))

    renderPlayground('/')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(tour.getState().autoStartPending).toBe(true)
  })

  it('starts on the redirected URL once the redirect has happened', async () => {
    usePlaygroundStore.setState({ restoredFromSave: true })
    act(() => tour.setState({ step: null, trigger: 'auto', autoStartPending: true }))
    renderPlayground('/')

    await act(async () => {
      await navigate('/examples/sum', { replace: true })
    })

    expect(screen.getByRole('dialog', { name: en('tour.editor.title') })).toBeTruthy()
  })
})

// jsdom lays nothing out, so these tests give the step's element, the card and the window their sizes.
describe('layout: scrolling, the bottom sheet and staying inside the window (AC-10, AC-11)', () => {
  let scrolls: { target: string | null; options: ScrollIntoViewOptions | undefined }[]
  let rects: Record<string, { x: number; y: number; width: number; height: number }>

  function setWindow(width: number, height: number) {
    Object.defineProperty(document.documentElement, 'clientWidth', { value: width, configurable: true })
    Object.defineProperty(document.documentElement, 'clientHeight', { value: height, configurable: true })
  }

  beforeEach(() => {
    scrolls = []
    rects = {}
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element, options) {
      scrolls.push({ target: this.getAttribute('data-tour'), options: options as ScrollIntoViewOptions | undefined })
    })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const key = this.getAttribute('data-tour') ?? this.getAttribute('data-test-rect') ?? ''
      return DOMRect.fromRect(rects[key] ?? { x: 0, y: 0, width: 0, height: 0 })
    })
    // The card's own size, which the placement reads, and each step element's height.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.getAttribute('role') === 'dialog' ? 360 : 0
    })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'dialog') return 200
      return rects[this.getAttribute('data-tour') ?? '']?.height ?? 0
    })
  })

  afterEach(() => {
    // Back to jsdom's own (zero) window size.
    Reflect.deleteProperty(document.documentElement, 'clientWidth')
    Reflect.deleteProperty(document.documentElement, 'clientHeight')
  })

  it('does not scroll when the step element is already fully on screen', () => {
    setWindow(1280, 800)
    rects.editor = { x: 20, y: 100, width: 600, height: 400 }

    renderWithAutoStart()

    expect(scrolls).toEqual([])
  })

  it('scrolls an element below the window to the middle of the screen, smoothly', () => {
    setWindow(1280, 800)
    rects.editor = { x: 20, y: 100, width: 600, height: 400 }
    renderWithAutoStart()
    rects.run = { x: 500, y: 900, width: 80, height: 36 }

    fireEvent.click(button('tour.next'))

    expect(scrolls).toEqual([{ target: 'run', options: { block: 'center', inline: 'nearest', behavior: 'smooth' } }])
  })

  it('scrolls an element taller than the window to its top instead of its middle', () => {
    setWindow(1280, 800)
    rects.editor = { x: 20, y: -50, width: 600, height: 1200 }

    renderWithAutoStart()

    expect(scrolls).toEqual([{ target: 'editor', options: { block: 'start', inline: 'nearest', behavior: 'smooth' } }])
  })

  it('scrolls an element cut off by a box it scrolls inside, like a tab in the scrolled tab bar', () => {
    setWindow(1280, 800)
    rects.editor = { x: 20, y: 100, width: 600, height: 400 }
    renderWithAutoStart()
    // The Run button is inside the window, but past the right edge of a narrow box that scrolls sideways.
    const clip = document.querySelector('[data-tour="run"]')!.parentElement!
    clip.setAttribute('data-test-rect', 'clip')
    rects.clip = { x: 0, y: 80, width: 300, height: 60 }
    rects.run = { x: 500, y: 90, width: 80, height: 36 }
    Object.defineProperty(clip, 'scrollWidth', { value: 700, configurable: true })
    Object.defineProperty(clip, 'clientWidth', { value: 300, configurable: true })

    fireEvent.click(button('tour.next'))

    expect(scrolls.map((scroll) => scroll.target)).toEqual(['run'])
  })

  it('keeps the floating card inside the window while its element is still above it', () => {
    setWindow(1280, 800)
    rects.editor = { x: 300, y: -521, width: 100, height: 34 } // e.g. before the page has scrolled up to it

    renderWithAutoStart()

    expect(dialog().style.top).toBe('16px')
    expect(dialog().style.left).toBe('294px')
  })

  it('shows the card as a bottom sheet on a narrow window, with no position of its own', () => {
    setWindow(390, 670)
    rects.editor = { x: 16, y: 120, width: 358, height: 300 }

    renderWithAutoStart()

    expect(dialog().style.top).toBe('')
    expect(dialog().style.left).toBe('')
  })

  it('on a narrow window, scrolls an element hidden behind the sheet up to the top of the screen', () => {
    setWindow(390, 670)
    // Its bottom is under where the 200px sheet starts (670 - 200 - 32 = 438).
    rects.editor = { x: 16, y: 300, width: 358, height: 300 }

    renderWithAutoStart()

    expect(scrolls).toEqual([{ target: 'editor', options: { block: 'start', inline: 'nearest', behavior: 'smooth' } }])
  })
})

describe('focus return (AC-9)', () => {
  it('gives focus back to the element that had it, while it is still on the page', () => {
    renderPlayground()
    const reset = screen.getByRole('button', { name: en('button.reset') })
    reset.focus()

    act(() => tour.getState().start('learn'))
    fireEvent.click(button('tour.skip'))

    expect(document.activeElement).toBe(reset)
  })

  it('falls back to the Run button when that element has left the page', () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    renderPlayground()
    outside.focus()

    act(() => tour.getState().start('learn'))
    outside.remove()
    fireEvent.click(button('tour.skip'))

    expect(document.activeElement).toBe(document.querySelector('[data-tour="run"]'))
  })
})

describe('tour copy', () => {
  const tourKeys = (Object.keys(translations.en) as TranslationKey[]).filter(
    (key) => key.startsWith('tour.') || key === 'learn.showTour',
  )

  it('has every tour text in Uzbek and Russian, not left in English (AC-13)', () => {
    for (const locale of ['uz', 'ru'] as const) {
      for (const key of tourKeys.filter((key) => key !== 'tour.stepOf')) {
        expect(translations[locale][key].trim(), `${locale} ${key}`).not.toBe('')
        expect(translations[locale][key], `${locale} ${key}`).not.toBe(translations.en[key])
      }
    }
  })
})
