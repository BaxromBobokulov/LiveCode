# 0003. First visit onboarding tour for the Playground

**Date**: 2026-11-29
**Status**: Accepted

## Summary

A new student who lands on the Playground now gets a short guided tour (five small cards). Each card dims the page, lights up one real part of the screen and says in one or two sentences what it is for: the code editor, the Run button, the step buttons, the Variables and array area, and the Problems tab. The tour is built in house (about two small files, no new library), is shown once per browser, can be skipped at any step, and can be opened again from a button on the Learn page.

## Context

A usability audit found that a first time visitor lands straight in the Playground with nothing that says what the page is or what they get from it. The page is dense (editor, Run, step buttons, an Execution panel with Variables, arrays, a loop tracker and a Console), and a beginner does not know where to look first. The answer has to arrive in the first five seconds, inside the app, pointing at the real controls. A separate marketing landing page was ruled out before this spec.

Forces at play:

- **Audience.** Beginners, many on phones and slow networks (`AGENTS.md`, "Loading and bundle size"). On a phone the panels stack (under 1000px), so a control the tour points at can be off screen or far down the page, and the tab bar can be scrolled sideways inside itself.
- **Do not interrupt real work.** A student who follows a teacher's link straight to `/problems/discount` has a job to do. A returning student who has used LiveCode before does not need a tour. Routing (spec 0002) already treats the first load of a bare `/` specially (it may redirect to the saved item).
- **Project rules.** No new npm package without asking (`AGENTS.md`, Important Constraints). Every saved value lives under the `livecode.` localStorage prefix with safe reads and writes. Every UI string goes through `translations.ts` in Uzbek, English and Russian. Colors come from named tokens, contrast is checked in both themes, touch targets are 44px, real interactive elements only, animations short and skipped under `prefers-reduced-motion`.
- **Analytics.** PostHog events are typed in `src/lib/analytics.ts` and never carry code or personal data. Whether students finish or skip the tour is the measure of whether it fixes the audit finding.

## Requirements

**User stories**:
- As a student opening LiveCode for the first time, I want a short guided tour of the Playground, so that I know within seconds what the page does and where to start.
- As a student who already knows the app, or who opened a shared problem link, I want to get straight to work without a tour in my way.
- As a student who skipped the tour, I want to be able to see it again later.

**Acceptance criteria**:
- **AC-1**: A browser is **new to the tour** when, on its first load ever, it has none of `livecode.tourSeen`, `livecode.code`, `livecode.problemId` or `livecode.exampleId` saved (changed preferences such as theme or language alone don't count). That first load saves `livecode.tourPending` (on any URL). Loading `/` while `livecode.tourPending` is saved and `livecode.tourSeen` is not shows the tour automatically once the Playground has rendered, starting at step 1.
- **AC-2**: The tour has exactly these five steps, in this order, each lighting up its real element: (1) the code editor panel, (2) the Run (*Ishga tushirish*) button, (3) the Previous / Auto Play / Next step controls, (4) the Variables and array canvas, (5) the Problems (*Masalalar*) tab. Each card shows "N / 5", a title and a body, using the copy in *Tour copy* below.
- **AC-3**: Every step has a visible Skip (*O'tkazib yuborish*) control. Escape also skips. Skipping or finishing closes the tour at once and returns focus to where it was.
- **AC-4**: Every step after the first has Back (*Orqaga*). Steps 1 to 4 have Next (*Keyingi*); step 5 has Got it (*Tushunarli*) instead, which finishes the tour.
- **AC-5**: Once the tour's card has been shown, `livecode.tourSeen` is saved (and `livecode.tourPending` removed) and the tour never starts by itself again in that browser: complete it or skip it, reload `/`, and it does not appear. After clearing localStorage, reloading `/` shows it again.
- **AC-6**: Loading any other URL first (`/problems/<slug>`, `/examples/<slug>`, `/problems`, `/examples`, `/learn`) never starts the tour in that page load (also not when the student then clicks the Playground tab), and does not mark it seen: the next page load that starts on `/` shows it.
- **AC-7**: A browser that already has LiveCode code or an open item saved and no `livecode.tourPending` (a returning student from before this feature) never gets the tour automatically. If localStorage can't be written (blocked site data), the tour never starts by itself, so it can't show on every visit.
- **AC-8**: The Learn screen has a "Show the Playground tour" button. Pressing it opens the Playground (whatever is open there) and starts the tour at step 1, whether or not it was seen before. *Updated 2026-11-29: it opens `/`, the free form Playground (spec 0002, AC-4b). The auto start no longer waits for a `/` redirect, since there is none.*
- **AC-9**: While the tour is open, the rest of the page cannot be clicked (clicks outside the card do nothing), Auto Play is paused, Tab and Shift+Tab stay inside the card, and the card is announced as a dialog with its title and body. On open, focus goes to Next (Got it on step 5); Escape works even while the code editor has focus. On close, focus returns to the element focused before, if it is still on the page, else to the Run button.
- **AC-10**: Before each step, the page scrolls so the lit element is on screen (also the Problems tab inside a sideways scrolled tab bar), and the light follows the element when the page scrolls, resizes or rotates, and when the layout moves under it (the editor or fonts finishing loading).
- **AC-11**: Under 640px wide, the card is a sheet pinned to the bottom of the screen and the lit element is scrolled to the top part of the screen above it. At 640px and wider, the card sits next to the lit element (below, else above, else to the right, else to the left) and stays fully inside the window.
- **AC-12**: If a step's element is not on the page or has zero width or height (checked on every measure, so it recovers when the element comes back) (for example the canvas while an error box hides the trace), that step's card is shown centered with the whole page dimmed, and the tour keeps working.
- **AC-13**: All tour text (titles, bodies, buttons, counter, the Learn button) comes from `translations.ts` in UZ, EN and RU, and switching language while the tour is open updates the card.
- **AC-14**: Both themes: the dimmed page, the light ring and the card meet contrast rules (text 4.5:1, ring 3:1 against what is next to it); every tour button is at least 44px tall; the card fades in for 150ms, skipped under `prefers-reduced-motion`, and page scrolling is instant then.
- **AC-16**: Leaving the Playground while the tour is open (Back, Forward, a tab, or a different item opening) ends it as skipped (`completed: false`), so it never reappears half way.
- **AC-15**: When the tour ends, one `tour_ended` analytics event is sent with `{ completed, step, trigger }`: `completed` true only for Got it, `step` the step it ended on (1 to 5), `trigger` `'auto'` or `'learn'`.

## Options considered

### Option 1: Small tour library

Add a maintained tour library (Driver.js, Shepherd, React Joyride, or similar) and configure the five steps.

**Pros**:
- Positioning, scrolling, the dim layer and keyboard handling come ready made.
- Well known pattern, little code to write.

**Cons**:
- A new dependency, which `AGENTS.md` forbids without a strong reason, plus its CSS, which fights the "Tailwind tokens only" rule and has to be themed for dark mode by hand.
- Adds weight to the Playground chunk for a feature most students see once; the project is tuning bundle size for slow mobile networks.
- The tricky parts here (the stacked phone layout, the sideways scrolling tab bar, targets that may be hidden by an error or a maximized panel) still need custom code around it.

### Option 2: Custom spotlight overlay reusing `Tooltip`

Extend the existing `Tooltip` component so it can show the tour cards next to each element.

**Pros**:
- Reuses a component already in the codebase.

**Cons**:
- `Tooltip` is CSS positioned inside its wrapper (`absolute top-full`, one left or right flip) and hidden from screen readers. A tour card needs a dimmed page, fixed positioning across the whole window, flipping on four sides, a focus trap and dialog semantics, so almost nothing carries over, and bending `Tooltip` to do it would make the small component hard to read.
- Every target would need wrapping in a tour aware `Tooltip`, touching many components.

### Option 3: Custom spotlight overlay, new small component (recommended)

One `TourOverlay` component, a tiny pure function that picks where the card goes, and a small `tourStore`. Targets are marked with a `data-tour` attribute; the overlay measures them with `getBoundingClientRect()` and draws a lit hole with a box shadow scrim.

**Pros**:
- No new dependency; Tailwind tokens, so both themes work for free.
- The placement rule is a pure function that can be unit tested.
- Fits the phone layout exactly (bottom sheet) and handles missing targets.

**Cons**:
- About 200 lines to own and maintain: scrolling, focus trap and positioning are ours to get right.
- Measuring on scroll and resize is a small ongoing cost while the tour is open (one `requestAnimationFrame` per event).

## Decision

**Chosen option**: Option 3: Custom spotlight overlay, new small component.

The tour is a small custom overlay (`TourOverlay`) driven by a new `tourStore`, pointing at elements marked `data-tour="…"`, with no new dependency. `Tooltip` is not reused, because its positioning model (inside a wrapper, two sides, hidden from screen readers) does not match a dialog that moves across the whole window.

## Rationale

The engineer prefers no new dependency, and the project rules make that the default unless there is a strong reason. A library would save the positioning code, but the hard cases here are project specific (stacked layout, the scrolling tab bar, panels that can be maximized or hidden by an error box), so the custom code would be needed either way, and the library's own CSS would have to be themed against our tokens. The five steps are fixed and few, so a full tour engine is more than the problem needs.

Reusing `Tooltip` looked attractive but its logic is one line of flip math tied to a wrapper element. What the tour needs (fixed positioning over the whole page, four sides, a bottom sheet on phones) is a different shape, and putting it into `Tooltip` would hurt the readability `AGENTS.md` asks for. A separate pure `placeTourCard()` keeps the math testable and the component readable.

Showing the tour only to brand new browsers that load `/` first answers both the audit (new visitors) and the "do not interrupt" constraint (deep links, returning students). Saving the seen flag when the card is first shown (not when it ends) matches "shown once per browser" even if the tab is closed mid tour; the Learn button covers anyone who wants it again.

## Feature design

**Data model sketch**:
No database. One new localStorage key and one in memory store:

| Name | Where | Type | Notes |
|---|---|---|---|
| `livecode.tourSeen` | localStorage | `"1"` or absent | Written when the tour's card first renders (any trigger). Read once at startup. Safe `try`/`catch` reads and writes like `settingsStore`. |
| `livecode.tourPending` | localStorage | `"1"` or absent | Written on a new browser's first load, on any URL; removed with the `tourSeen` write. Keeps a student who arrived by a deep link eligible for their first `/`. |
| `tourStore.step` | Zustand, not saved | `number \| null` | `null` closed, `0` to `4` the open step. |
| `tourStore.trigger` | Zustand, not saved | `'auto' \| 'learn'` | Who opened it, for the analytics event. |
| `tourStore.autoStartPending` | Zustand, not saved | `boolean` | Decided once at startup (see invariants), consumed by the first Playground render. |

The five steps are a constant list `tourSteps` in `src/features/playground/tourSteps.ts`: `{ target: TourTarget, title: TranslationKey, body: TranslationKey }`, where `TourTarget` is `'editor' | 'run' | 'stepControls' | 'canvas' | 'problemsTab'`.

**State transitions**:
closed → open(step 0) on `start(trigger)`. open(n) → open(n+1) on Next (n < 4). open(n) → open(n−1) on Back (n > 0). open(n) → closed on Skip or Escape (`completed: false`). open(4) → closed on Got it (`completed: true`).

**API surface** (store actions and components, no HTTP):

| Name | Kind | Key inputs | Key outputs / effect | Notes |
|---|---|---|---|---|
| `tourStore.start(trigger)` | action | `'auto' \| 'learn'` | `step = 0`, clears `autoStartPending` | Safe to call twice (StrictMode): a second call while open does nothing. Called from a `PlaygroundScreen` effect for `'auto'` (reads `autoStartPending` in the effect, never in render), or by the Learn button right after `navigate()`; the overlay reads the store when it mounts, so the order is safe while the Playground chunk downloads. |
| `tourStore.markSeen()` | action | none | saves `livecode.tourSeen`, removes `livecode.tourPending` | Called by `TourOverlay` once its card has rendered, so a chunk that fails to load doesn't burn the flag. |
| `tourStore.next()` / `back()` | action | none | `step ± 1`, clamped to 0 to 4 | |
| `tourStore.end(completed)` | action | `boolean` | `step = null`, sends `tour_ended` | Only sends if it was open. Also called with `false` by an effect in `App` when `route.tab` leaves `'playground'` or the open item changes (not from an unmount cleanup, which StrictMode would run right after start). |
| `placeTourCard(target, card, viewport)` | pure function, `src/features/playground/tourPlacement.ts` | rects (`{top,left,width,height}`), viewport `{width,height}` | `{ mode: 'sheet' } \| { mode: 'float', top, left }` | Under 640px always `sheet`. Otherwise below, above, right, left (12px gap), clamped 16px inside the window; if none fits, `float` centered at the bottom of the window. `target` null → centered. |
| `TourOverlay` | component, `src/features/playground/TourOverlay.tsx` | reads `tourStore` | the scrim, the lit hole and the card | Rendered by `PlaygroundScreen`. |
| `data-tour` attribute (plus `scroll-mt-4`) | markup | one value of `TourTarget` | marks the element | On the editor `<section>`, the Run `Button`, the step buttons row, the canvas `div`, and the Problems tab link (via a new optional `dataTour` on the tab item in `Tabs`). |
| Learn button | `LearnScreen` | none | `navigate(playgroundPath(store))` then `start('learn')` | A secondary `Button` under the paragraphs. |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Auto start check | "new to the tour" | At `tourStore` creation: `livecode.tourPending` saved, or none of `livecode.tourSeen`, `livecode.code`, `livecode.problemId`, `livecode.exampleId` saved (then `livecode.tourPending` is written now; if that write throws, not eligible). And `livecode.tourSeen` absent. `tourStore` is imported by `App.tsx` (after `migrateStorage`, which `main.tsx` imports first), before any store subscription has saved anything. |
| Auto start check | "first URL is `/`" | `window.location.pathname === '/'` read at the same moment (the URL the app started on, before any redirect). |
| Card text | title, body, buttons, counter | `translations.ts` keys `tour.*` through `t()` (active locale). |
| Counter | "N / 5" | `step + 1` and `tourSteps.length`. |
| Lit hole | position and size | `getBoundingClientRect()` of `[data-tour="<target>"]`, padded 6px, measured on step change, scroll (capture phase, so inner scrolling areas count), resize, and a `ResizeObserver` on the target and `document.body`, at most once per `requestAnimationFrame`. Zero width or height means missing. |
| Card position | `sheet` or `float` coordinates | `placeTourCard()` from the hole, the card's own measured size and `window.innerWidth/innerHeight`. |
| Analytics | `completed`, `step`, `trigger` | `end(completed)` argument, `step + 1`, `tourStore.trigger`. |
| Scroll before a step | where to scroll | Sheet mode: `scrollIntoView({ block: 'start' })` (the target's `scroll-mt-4`); float mode: `block: 'center'` for targets shorter than the window, `'start'` for taller; `inline: 'nearest'` always (reveals the tab in the tab bar); `behavior: 'auto'` under reduced motion, else `'smooth'`. Skipped if the target's rect is already fully on screen. The targets carry `scroll-mt-4`. The ring follows during a smooth scroll because scroll events re-measure. |

**Tour copy** (keys in `translations.ts`, all three languages):

| Key | UZ | EN | RU |
|---|---|---|---|
| `tour.editor.title` | Kodni shu yerga yozing | Write C code here | Пишите код на C здесь |
| `tour.editor.body` | LiveCode C dasturingiz qanday ishlashini qatorma-qator ko'rsatadi. Kodni o'zingiz yozing yoki tayyor misoldan boshlang. | LiveCode shows how your C program runs, one line at a time. Type your own code here, or start from a ready-made example. | LiveCode показывает, как выполняется ваша программа на C, строка за строкой. Напишите свой код или начните с готового примера. |
| `tour.run.title` | Ishga tushirish tugmasini bosing | Press Run | Нажмите «Запустить» |
| `tour.run.body` | Dastur bajariladi va qadamlari o'zi ko'rsatila boshlaydi. Bajarilayotgan qator muharrirda belgilanadi. | Your program runs and its steps start playing by themselves. The line being run is highlighted in the editor. | Программа выполнится, и её шаги начнут показываться сами. Выполняемая строка подсвечивается в редакторе. |
| `tour.steps.title` | Qadamma-qadam yuring | Go one step at a time | Идите шаг за шагом |
| `tour.steps.body` | Oldingi va Keyingi tugmalari bilan o'z sur'atingizda yuring. Avto ijro qadamlarni o'zi almashtiradi. | Use Previous and Next to move at your own pace. Auto Play steps through by itself. | Кнопками «Назад» и «Далее» двигайтесь в своём темпе. «Автошаг» переключает шаги сам. |
| `tour.canvas.title` | O'zgarishlarni kuzating | Watch the values change | Следите за значениями |
| `tour.canvas.body` | Bu yerda o'zgaruvchilar va massivlar ko'rinadi, hozir o'zgargani belgilanadi. Tepadagi matn har bir qadamni oddiy tilda tushuntiradi. | Variables and arrays appear here, and whatever just changed is highlighted. The text above explains each step in plain words. | Здесь видны переменные и массивы, а то, что только что изменилось, подсвечено. Текст выше объясняет каждый шаг простыми словами. |
| `tour.problems.title` | Masalalar bilan mashq qiling | Practise with problems | Тренируйтесь на задачах |
| `tour.problems.body` | Tayyor bo'lsangiz, Masalalar bo'limini oching: o'zingiz dastur yozing yoki xatoni toping, so'ng Tekshirish tugmasini bosing. | When you're ready, open Problems: write your own program or find the bug, then press Check. | Когда будете готовы, откройте «Задачи»: напишите свою программу или найдите ошибку и нажмите «Проверить». |
| `tour.stepOf` | {current} / {total} | {current} / {total} | {current} / {total} |
| `tour.skip` | O'tkazib yuborish | Skip tour | Пропустить |
| `tour.back` | Orqaga | Back | Назад |
| `tour.next` | Keyingi | Next | Далее |
| `tour.done` | Tushunarli | Got it | Понятно |
| `learn.showTour` | Maydon bo'ylab qisqa tanishuv | Show the Playground tour | Показать тур по песочнице |

**Visual design** (no reference mockup exists for this screen, so it is built only from existing tokens and components):
- Scrim: new token `scrim` in `colors.css` (light `rgb(15 17 21 / 0.6)`, dark `rgb(0 0 0 / 0.6)`), drawn as the lit hole's `box-shadow: 0 0 0 9999px var(--color-scrim)`. The hole is `rounded-panel` (10px) with a 2px `accentText` outline: 5.18:1 next to the bright hole in light, 6.19:1 on the dark scrim (accent itself would be 1.05:1 on the light scrim).
- Card: `bg-panel`, `border-border`, `rounded-panel`, `shadow`, width `min(22.5rem, 100vw − 2rem)`, padding 18px (`p-4.5`). Counter `text-body-sm text-textMuted`, title `text-body-md font-semibold text-text`, body `text-body-md text-text`. Buttons: Skip a text style button (`text-textMuted`, hover `text-text`) on the left; Back `Button variant="secondary"`, Next / Got it `Button` (primary) on the right; all with `min-h-11` touch area.
- Sheet mode: fixed to the bottom with 16px (`inset-x-4 bottom-4`) margins, same card styling.
- Layering: `z-400`, above `Tooltip` (300) and CodeMirror's gutter (200).

**Key invariants**:
- At most one tour open at a time; `step` is `null` or 0 to 4.
- The auto start decision is made once per page load, never again in that load (navigating to `/` later in the same load does not start it).
- `livecode.tourSeen` and `livecode.tourPending` are only touched by `tourStore`.
- Exactly one `tour_ended` event per opened tour.
- The overlay never changes the store's code, trace or URL. The Learn button's navigation is the only route change, and it happens before `start`.

**Security model**: no data leaves the browser except the one anonymous `tour_ended` event (three fields, no code, no text, no ids). Nothing new to protect.

**Critical test scenarios**:
- Happy path: empty localStorage, load `/`, tour appears; Next through 5 steps; Got it; reload; no tour. Verifies **AC-1**, **AC-2**, **AC-4**, **AC-5**.
- Skip: open, Skip at step 2; reload; no tour; clear localStorage; reload; tour at step 1. Verifies **AC-3**, **AC-5**.
- Deep link: empty localStorage, load `/problems/discount`, no tour; then click the Playground tab, still no tour; load `/` again, the tour shows (`tourPending` kept it eligible). Verifies **AC-1**, **AC-6**.
- Leaving mid tour: open the tour, press the Examples tab, come back: no tour, one `tour_ended` with `completed: false`. Verifies **AC-16**.
- Returning student: `livecode.code` set, load `/`, no tour. Verifies **AC-7**.
- Re-trigger: from Learn, press the button, the Playground opens with the tour at step 1. Verifies **AC-8**.
- Phone (390×750): each step's element is on screen above the bottom sheet, the Problems tab is scrolled into its bar. Verifies **AC-10**, **AC-11**.
- Missing target: make Run fail (error box hides the canvas), open the tour from Learn, step 4 is centered. Verifies **AC-12**.
- Unit: `placeTourCard` picks sheet under 640px, below / above / right / left / bottom fallback, and clamps inside the window. `tourStore` start, next, back, end, the seen flag and the eligibility rule. Verifies **AC-5**, **AC-6**, **AC-7**, **AC-11**, **AC-15**.

## Build plan

Tracer Bullet: the first task makes the whole thread (decide, show, persist, dismiss) work end to end with one step; the next tasks thicken it.

1. `tourStore` (eligibility snapshot, `start`, `next`, `back`, `end`, `livecode.tourSeen`), `tour_ended` in `AnalyticsEvents`, a first `TourOverlay` showing step 1 with Skip, rendered from `PlaygroundScreen` and auto started on mount; `scrim` token. Satisfies **AC-1**, **AC-3**, **AC-5**, **AC-6**, **AC-7**, **AC-15**.
2. All five steps: `tourSteps`, `data-tour` attributes (editor, Run, step controls, canvas, Problems tab via `Tabs`), Back / Next / Got it, the counter. Satisfies **AC-2**, **AC-4**.
3. Translations for every `tour.*` key and `learn.showTour` in UZ, EN, RU. Satisfies **AC-13**.
4. `placeTourCard()` with unit tests; measuring on scroll and resize; scrolling each target into view; sheet mode under 640px; centered fallback for a missing target. Satisfies **AC-10**, **AC-11**, **AC-12**.
5. Dialog semantics, focus trap, Escape (capture phase), focus return, blocking clicks, pausing Auto Play, ending the tour on leaving the Playground, the 150ms fade and reduced motion. Satisfies **AC-3**, **AC-9**, **AC-14**, **AC-16**.
6. Learn screen button. Satisfies **AC-8**.
7. `tourStore` unit tests; lint, typecheck, tests; check both themes and a 390px phone in the real app, including contrast. Satisfies **AC-5**, **AC-14**, all.

## Consequences

**Positive**:
- New students get an answer to "what is this" in the first seconds, pointing at the real controls.
- No new dependency and no extra download outside the Playground chunk (the overlay lives in `src/features/playground/`; only the tiny `tourStore` is in the startup code).
- The `tour_ended` event shows whether the tour is finished or skipped, and where.

**Negative / tradeoffs**:
- The team owns positioning, scrolling and focus trap code that a library would have provided.
- Returning students from before this ship never see the tour unless they find the Learn button.
- Saving "seen" at start means a student who closes the tab mid tour does not get it again automatically.
- Elements the tour points at now carry `data-tour` attributes; renaming or moving one of them can silently send that step to the centered fallback. A unit test can't easily prove each target is on the page, so the manual check in task 7 is the guard.

**Neutral**:
- Two new localStorage keys (`livecode.tourSeen`, `livecode.tourPending`) and one new color token (`scrim`).
- The copy is intentionally short; the Learn page remains the longer explanation.

## Follow-up

- [ ] `/sync`: add `livecode.tourSeen`, `livecode.tourPending`, the `scrim` token, the `tour_ended` event and the tour itself to `AGENTS.md` (State Management Rules, Styling Rules, analytics list).
- [ ] Revisit the tour once the stacked phone layout gets its own solution (`AGENTS.md`, "Stacked layout … intentionally deferred"), since a fixed bottom bar would change where steps 2 and 3 point.
- [ ] After a few weeks of `tour_ended` data, decide whether to shorten the tour (high skip rate at a given step) or show it to returning students too.
