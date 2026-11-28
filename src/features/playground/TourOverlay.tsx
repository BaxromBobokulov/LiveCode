import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import Button from '../../components/Button'
import { useTranslation } from '../../i18n/useTranslation'
import { usePlaygroundStore } from '../../store/playgroundStore'
import { useTourStore } from '../../store/tourStore'
import { placeTourCard, SHEET_BELOW_WIDTH, type Box, type CardPlacement } from './tourPlacement'
import { tourSteps } from './tourSteps'

/** Room left around the lit element, so its border isn't flush with the dimmed page. */
const HOLE_PADDING = 6
/** The sheet's distance from the bottom of the screen plus its own gap above it (bottom-4, and 1rem). */
const SHEET_SPACE = 32

/** The visible page: the window minus its scrollbars (innerWidth would put the card under the scrollbar). */
function viewportSize() {
  return { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight }
}

function findTarget(step: number): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${tourSteps[step].target}"]`)
}

/** The lit hole around an element, or null when it isn't on the page or has no size (e.g. a hidden panel). */
function holeAround(element: HTMLElement | null): Box | null {
  if (!element) return null
  const box = element.getBoundingClientRect()
  if (box.width === 0 || box.height === 0) return null
  return {
    top: box.top - HOLE_PADDING,
    left: box.left - HOLE_PADDING,
    width: box.width + 2 * HOLE_PADDING,
    height: box.height + 2 * HOLE_PADDING,
  }
}

/**
 * Whether the element can be seen whole: inside the window (above the sheet, when the card is one), and not
 * cut off by a box it scrolls inside, such as the tab bar on a narrow screen.
 */
function isFullyShown(element: HTMLElement, bottomLimit: number): boolean {
  const box = element.getBoundingClientRect()
  if (box.top < 0 || box.left < 0 || box.bottom > bottomLimit || box.right > viewportSize().width) return false
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollWidth <= parent.clientWidth && parent.scrollHeight <= parent.clientHeight) continue
    const clip = parent.getBoundingClientRect()
    if (box.left < clip.left || box.right > clip.right || box.top < clip.top || box.bottom > clip.bottom) return false
  }
  return true
}

/**
 * The first visit tour (docs/specs/0003-first-visit-onboarding-tour.md): dims the page, lights up one element
 * per step and shows a small card about it. Drawn over the whole app (a portal into <body>), while the app
 * itself is inert, so nothing behind it can be clicked, tabbed to or read out until the tour closes.
 */
function TourOverlay() {
  const step = useTourStore((state) => state.step)
  if (step === null) return null
  return <OpenTour step={step} />
}

function OpenTour({ step }: { step: number }) {
  const next = useTourStore((state) => state.next)
  const back = useTourStore((state) => state.back)
  const end = useTourStore((state) => state.end)
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const titleId = useId()
  const bodyId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const [layout, setLayout] = useState<{ hole: Box | null; placement: CardPlacement } | null>(null)
  const isLast = step === tourSteps.length - 1
  const { title, body } = tourSteps[step]

  // Opening: Auto Play stops, the app behind becomes inert, and the tour counts as seen once its card is up.
  // Closing gives focus back to where it was (or to Run, if that element has gone, e.g. on an auto start).
  useEffect(() => {
    usePlaygroundStore.getState().pause()
    useTourStore.getState().markSeen()
    const previous = document.activeElement
    const root = document.getElementById('root')
    if (root) root.inert = true
    return () => {
      if (root) root.inert = false
      const returnTo = previous instanceof HTMLElement && previous !== document.body && previous.isConnected
        ? previous
        : document.querySelector<HTMLElement>('[data-tour="run"]')
      returnTo?.focus({ preventScroll: true })
    }
  }, [])

  // Escape skips, wherever focus is. Capture phase, so the code editor's own Escape handling can't swallow it.
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      end(false)
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [end])

  // Each step's main button takes focus once the card has been placed (an invisible button can't take focus).
  const isPlaced = layout !== null
  useEffect(() => {
    if (isPlaced) primaryRef.current?.focus({ preventScroll: true })
  }, [step, isPlaced])

  // Each step brings its element on screen.
  useEffect(() => {
    const target = findTarget(step)
    if (!target) return
    const viewport = viewportSize()
    const sheet = viewport.width < SHEET_BELOW_WIDTH
    const cardHeight = cardRef.current?.offsetHeight ?? 0
    const bottomLimit = sheet ? viewport.height - cardHeight - SHEET_SPACE : viewport.height
    if (isFullyShown(target, bottomLimit)) return
    const tall = target.offsetHeight > bottomLimit
    target.scrollIntoView({
      block: sheet || tall ? 'start' : 'center',
      inline: 'nearest',
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }, [step, reduceMotion])

  // Measured before the first paint and again whenever anything could move the element or the card: scrolling
  // (also inside a panel, hence the capture phase), the window resizing or turning, and the layout changing
  // under it (the code editor or a font finishing loading). At most once per frame.
  useLayoutEffect(() => {
    let frame = 0
    function measure() {
      frame = 0
      const card = cardRef.current
      if (!card) return
      const hole = holeAround(findTarget(step))
      const viewport = viewportSize()
      setLayout({ hole, placement: placeTourCard(hole, { width: card.offsetWidth, height: card.offsetHeight }, viewport) })
    }
    function schedule() {
      if (frame === 0) frame = requestAnimationFrame(measure)
    }
    measure()
    const observer = new ResizeObserver(schedule)
    // The target is only the one on the page now; body catches the layout around it changing, including a missing
    // target coming back (e.g. the canvas reappearing), which measure() then finds again by its data-tour attribute.
    observer.observe(document.body)
    if (cardRef.current) observer.observe(cardRef.current)
    const target = findTarget(step)
    if (target) observer.observe(target)
    window.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
    }
  }, [step])

  // Tab and Shift+Tab go round the card's buttons, never out of it.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'))
    if (buttons.length === 0) return
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const hole = layout?.hole ?? null
  const placement = layout?.placement
  const cardPosition =
    placement?.mode === 'float' ? 'fixed w-[min(22.5rem,calc(100vw-2rem))]' : 'fixed inset-x-4 bottom-4'

  return createPortal(
    // The whole screen catches clicks, so nothing behind the tour can be pressed. The scrim is the lit hole's
    // huge shadow, so the hole itself stays undimmed; with no element to light, the layer itself is dimmed.
    <div className={`fixed inset-0 z-400 ${hole ? '' : 'bg-scrim'}`}>
      {hole && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-panel shadow-[0_0_0_9999px_var(--color-scrim)] outline-2 outline-accentText"
          style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
        />
      )}
      <motion.div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={handleKeyDown}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className={`${cardPosition} flex flex-col gap-2 rounded-panel border border-border bg-panel p-4.5 shadow-lg ${
          layout ? '' : 'invisible'
        }`}
        style={placement?.mode === 'float' ? { top: placement.top, left: placement.left } : undefined}
      >
        <p className="text-body-sm font-semibold text-textMuted">
          {t('tour.stepOf', { current: step + 1, total: tourSteps.length })}
        </p>
        <h2 id={titleId} className="text-body-lg font-semibold text-text">
          {t(title)}
        </h2>
        <p id={bodyId} className="text-body-md text-text">
          {t(body)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => end(false)}
            className="mr-auto min-h-11 rounded-control px-1 text-body-sm font-semibold text-textMuted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            {t('tour.skip')}
          </button>
          {step > 0 && (
            <Button variant="secondary" className="min-h-11" onClick={back}>
              {t('tour.back')}
            </Button>
          )}
          <Button ref={primaryRef} className="min-h-11" onClick={isLast ? () => end(true) : next}>
            {isLast ? t('tour.done') : t('tour.next')}
          </Button>
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}

export default TourOverlay
