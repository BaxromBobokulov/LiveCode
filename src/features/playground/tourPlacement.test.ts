import { describe, expect, it } from 'vitest'
import { placeTourCard } from './tourPlacement'

const card = { width: 360, height: 200 }
const desktop = { width: 1280, height: 800 }

describe('placeTourCard', () => {
  it('is a bottom sheet on a narrow window, wherever the element is', () => {
    expect(placeTourCard({ top: 100, left: 20, width: 100, height: 40 }, card, { width: 390, height: 750 })).toEqual({
      mode: 'sheet',
    })
    expect(placeTourCard(null, card, { width: 639, height: 750 })).toEqual({ mode: 'sheet' })
  })

  it('goes below the element, lined up with its left edge', () => {
    expect(placeTourCard({ top: 100, left: 300, width: 80, height: 36 }, card, desktop)).toEqual({
      mode: 'float',
      top: 148,
      left: 300,
    })
  })

  it('goes above when there is no room below', () => {
    expect(placeTourCard({ top: 600, left: 300, width: 80, height: 36 }, card, desktop)).toEqual({
      mode: 'float',
      top: 388,
      left: 300,
    })
  })

  it('goes to the right of a tall element, then to the left', () => {
    const tallLeft = { top: 50, left: 30, width: 600, height: 740 }
    expect(placeTourCard(tallLeft, card, desktop)).toEqual({ mode: 'float', top: 50, left: 642 })
    const tallRight = { top: 50, left: 650, width: 600, height: 740 }
    expect(placeTourCard(tallRight, card, desktop)).toEqual({ mode: 'float', top: 50, left: 278 })
  })

  it('floats at the bottom center over an element bigger than the window', () => {
    expect(placeTourCard({ top: -50, left: 0, width: 1280, height: 1200 }, card, desktop)).toEqual({
      mode: 'float',
      top: 584,
      left: 460,
    })
  })

  it('stays inside the window next to an element at its edge', () => {
    // At the right edge: pulled in so the card ends 16px from the edge.
    expect(placeTourCard({ top: 20, left: 1200, width: 60, height: 40 }, card, desktop)).toEqual({
      mode: 'float',
      top: 72,
      left: 904,
    })
    // Partly scrolled off the top: lined up with the top margin instead.
    expect(placeTourCard({ top: -100, left: 30, width: 600, height: 1000 }, card, desktop)).toEqual({
      mode: 'float',
      top: 16,
      left: 642,
    })
  })

  it('stays inside the window while the element is still scrolled off it (above or below)', () => {
    // Above the window, e.g. the Problems tab before the page has scrolled up to it.
    const above = placeTourCard({ top: -521, left: 300, width: 100, height: 34 }, card, desktop)
    // Below the window, e.g. the canvas before the page has scrolled down to it.
    const below = placeTourCard({ top: 1100, left: 300, width: 100, height: 40 }, card, desktop)
    for (const placement of [above, below]) {
      if (placement.mode !== 'float') throw new Error('expected a floating card')
      expect(placement.top).toBeGreaterThanOrEqual(16)
      expect(placement.top + card.height).toBeLessThanOrEqual(desktop.height - 16)
    }
  })

  it('is centered when the step has no element on the page', () => {
    expect(placeTourCard(null, card, desktop)).toEqual({ mode: 'float', top: 300, left: 460 })
  })
})
