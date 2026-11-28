/** A box on screen, in viewport pixels (what getBoundingClientRect gives). */
export type Box = { top: number; left: number; width: number; height: number }

/** Where the tour card goes: a sheet pinned to the bottom of the screen, or floating at a position. */
export type CardPlacement = { mode: 'sheet' } | { mode: 'float'; top: number; left: number }

/** Below this window width the card is always a bottom sheet (phones). */
export const SHEET_BELOW_WIDTH = 640
/** Space between the lit element and the card. */
const GAP = 12
/** The card never comes closer than this to the window's edges. */
const MARGIN = 16

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Picks where the tour card goes for a lit element (`target`, null when the step's element isn't on the page),
 * given the card's own size and the window's size. Under SHEET_BELOW_WIDTH: a bottom sheet. Otherwise the card
 * goes below the element, else above, else to its right, else to its left, always fully inside the window;
 * when none of those fit (an element bigger than the window), it floats at the bottom center, over the element.
 * With no element it is centered in the window.
 */
export function placeTourCard(
  target: Box | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number },
): CardPlacement {
  if (viewport.width < SHEET_BELOW_WIDTH) return { mode: 'sheet' }

  const maxLeft = viewport.width - card.width - MARGIN
  const maxTop = viewport.height - card.height - MARGIN
  const centeredLeft = (viewport.width - card.width) / 2

  if (target === null) {
    return { mode: 'float', top: clamp((viewport.height - card.height) / 2, MARGIN, maxTop), left: centeredLeft }
  }

  const bottom = target.top + target.height
  const right = target.left + target.width
  // Below or above: lined up with the element's left edge, moved in if that would run off the window.
  const alignedLeft = clamp(target.left, MARGIN, maxLeft)
  // Clamped too, so the card stays on screen while the element itself is still scrolled above or below the window.
  if (bottom + GAP + card.height <= viewport.height - MARGIN) {
    return { mode: 'float', top: clamp(bottom + GAP, MARGIN, maxTop), left: alignedLeft }
  }
  if (target.top - GAP - card.height >= MARGIN) {
    return { mode: 'float', top: clamp(target.top - GAP - card.height, MARGIN, maxTop), left: alignedLeft }
  }
  // Right or left: lined up with the element's top edge, moved in if that would run off the window.
  const alignedTop = clamp(target.top, MARGIN, maxTop)
  if (right + GAP + card.width <= viewport.width - MARGIN) {
    return { mode: 'float', top: alignedTop, left: right + GAP }
  }
  if (target.left - GAP - card.width >= MARGIN) {
    return { mode: 'float', top: alignedTop, left: target.left - GAP - card.width }
  }
  return { mode: 'float', top: maxTop, left: centeredLeft }
}
