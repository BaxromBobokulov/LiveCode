# Review, seo-social-preview (first visit onboarding tour), 2026-11-29

**Reviewed by**: Sonnet 5.5 (same family as author)
**Scope**: 21 files, branch vs main (all uncommitted)
**Verdict**: Approve with nits

## Summary
Adds the five step first-visit tour: a small `tourStore` (eligibility, seen/pending flags, `tour_ended`), a custom `TourOverlay` (inert app, focus trap, Escape, ResizeObserver measuring, sheet/float placement), a pure `placeTourCard`, `data-tour` markers, a Learn button, and UZ/EN/RU copy. It matches spec 0003 closely, no blockers or majors found. `npx vitest run` from D:\codevision: 17 files, 431 tests pass.

## Minor
### 🟡 Auto start vs. the first-load `/` redirect depends on chunk timing, `src/App.tsx:57-70`
**Problem**: The App effect ends the tour when the item changes while on the Playground. A pending browser that deep-linked first, then loads `/`, is redirected by `useRouteSync` to its saved item. That is safe today only because the lazy Playground chunk suspends, so the redirect effect runs before `PlaygroundScreen` starts the tour. If the chunk is ever cached or prefetched, child effects run before the parent's redirect effect: the tour would open, `markSeen` would run, and the redirect would end it as skipped at once.
**Why it matters**: The student would lose the tour silently and the `tour_ended` data would show a bogus skip at step 1.
**Suggested fix**: Ignore the `'/'` to saved item replace in the App effect (for example skip when `previous.kind === null` on the first route change of the load), or add a test pinning the order. Uncertain risk, not reproduced.

### 🟡 No test for scroll into view, sheet mode or focus return to a previous element, `src/features/playground/TourOverlay.test.ts`
**Problem**: Overlay tests cover steps, inert, trap, Escape, missing target and i18n. Nothing exercises the scroll-into-view branching (`isFullyShown`, `tall`), the under-640px sheet class, or focus returning to a still-connected previous element (only the Run fallback is tested). `isFullyShown`'s scroll-parent clip logic is untested pure-ish logic.
**Why it matters**: These are the phone behaviours (AC-10, AC-11) and are covered only by manual verify.
**Suggested fix**: Add jsdom tests with mocked rects and `scrollIntoView`, or extract `isFullyShown` for a unit test.

## Nits
- ⚪ `src/features/playground/TourOverlay.tsx:194`, the cleanup's `const back` shadows the store action `back` from the component scope; rename to `returnTo`.
- ⚪ `src/features/playground/TourOverlay.tsx:256-257`, the ResizeObserver only observes the target found at effect time; the "recovers when the element comes back" case relies on the `document.body` observer. Worth a one line comment.
- ⚪ `src/store/tourStore.ts:71`, the store writes `livecode.tourPending` as a side effect of module load. This is spec mandated and documented, but it makes import order load bearing; the existing comment covers it, keep it next to the `App.tsx` import too.
- ⚪ `src/components/Button.tsx:3-5`, `ref` added to props explicitly; fine for React 19, just confirm it matches how `ExecutionPanel` already passes `ref` (it does).

## Strengths
- Eligibility rule is a small pure, injectable function (`shouldAutoStart`) with failure-safe storage handling and thorough unit tests, including the blocked storage case.
- Overlay handles the hard cases deliberately: `inert` on `#root` instead of a hand rolled click blocker, capture phase Escape, focus return fallback to Run, centered fallback for missing or zero size targets, reduced motion respected.
- `placeTourCard` is pure and testable; copy, analytics event, token (`scrim`) and docs updates all follow AGENTS.md rules and the spec.

## Test coverage
Good: store transitions and eligibility, placement, overlay behaviour (steps, Skip, Escape, inert, focus, i18n completeness), App route leave (AC-16), Learn button. Gaps: scrolling logic and sheet layout (see Minor), covered only by the manual verify.
