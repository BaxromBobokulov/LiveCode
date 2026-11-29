# Scope: LiveCode

A browser app that teaches beginner programmers how C code runs, one step at a time, with live variables, arrays, loops and console output. This slice adds pointer and struct visualization: students see an arrow from a pointer to the variable it points to, and each struct as one box of named fields.

**Build approach:** Tracer Bullet (every feature works end to end through engine, trace and UI before the next one thickens it).
**Workflow:** Beta (after `/develop`: `/check verify`, then `/test`). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (e.g. `· GA`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Playground and interpreter | Existing | existing |
| 2 | Examples | Existing | existing |
| 3 | Problems (Masalalar) | Existing | existing |
| 4 | Learn | Existing | existing |
| 5 | Pointer arrows | Slice 1 | in-progress |
| 6 | Struct boxes | Slice 1 | in-progress |
| 7 | Pointer and struct examples | Slice 2 | planned |
| 8 | Pointer and struct problems | Slice 3 | planned |
| 9 | URL routing | Routing | done |
| 10 | First visit onboarding tour | Onboarding | done |
| 11 | Prerendering per route | SEO | in-progress |

## Existing

### 1. Playground and interpreter · existing
Two panel workspace and the in browser C interpreter for the documented subset (lexer, parser, interpreter, explanations). code in `src/features/playground/`, `src/engine/`

### 2. Examples · existing
Curated walkthroughs whose steps are built with the `createTrace` helper. code in `src/data/examples/`, `src/engine/trace.ts`

### 3. Problems (Masalalar) · existing
Write and debug problems checked against test cases, grouped by topic. code in `src/data/problems/`, `src/features/problems/`

### 4. Learn · existing
Short explanation of how the tool works. code in `src/features/learn/`

## Slice 1: Ship what is built

The thread already runs end to end in the uncommitted working tree: the engine tracks fake addresses, `pointsTo`, struct fields and arrays of structs, and the panels draw them. 317 engine tests and typecheck pass. This slice proves it in the real app and lands it.

### 5. Pointer arrows · in-progress
A pointer is drawn as an arrow from its box to the box of the variable it points to, with fake addresses on every box, so students see where `p` points rather than reading a number. Covers plain pointers, `NULL`, pointer parameters (`swap(&x, &y)`) and the caller's dashed boxes.
**Done when:** in the real app, `int *p = &x;` draws an arrow to `x`; re pointing redraws it; `*p = 10` highlights `x`; `NULL` shows "points to nothing" with no arrow; `swap(&a, &b)` shows two arrows into the caller's boxes that stay apart; arrows follow the boxes on resize; reduced motion skips the draw animation; both themes keep contrast.
- [x] Build it: engine + `VariablesPanel` arrow overlay (uncommitted working tree)
- [x] Verify it: `/check verify pointer arrows`
- [ ] Test it: `/test pointer arrows`
code in `src/engine/`, `src/features/playground/VariablesPanel.tsx`

### 6. Struct boxes · in-progress
Each struct variable is one box titled `p : struct Point` with its fields as labelled rows (nested structs indented), and an array of structs is drawn as a row of small field boxes. Pointers to structs (`p->x`) reuse the arrows from #5.
**Done when:** in the real app, writing `p.x` tints only that row; copying a struct tints the whole box; `students[i].gpa` highlights the element and the field; `struct Point *q = &p;` draws an arrow to `p`'s box; a function changing a struct through a pointer shows the dashed caller box with only the written field tinted.
- [x] Build it: engine + `VariablesPanel` field rows + `ArrayVisualizer` struct array (uncommitted working tree)
- [ ] Verify it: `/check verify struct boxes`
- [ ] Test it: `/test struct boxes`
code in `src/engine/`, `src/features/playground/VariablesPanel.tsx`, `src/features/playground/ArrayVisualizer.tsx`

## Slice 2: Examples

### 7. Pointer and struct examples · needs a decision
Ready made programs in Examples so a student can watch arrows and struct boxes without writing code first, e.g. `swap(&a, &b)`, a `struct Point`, and changing a struct through a pointer.
**Done when:** at least one pointer example and one struct example appear in Examples, step through with correct arrows, addresses and field highlights, and their explanations read in all three languages.
- [ ] Design it (spec): `/architect pointer and struct examples`

The decision: `createTrace` today only knows numbers and arrays (no addresses, `pointsTo`, fields or a second function's scope), and `AGENTS.md` says examples are never routed through the interpreter. Extend the helper, or allow an exception.

## Slice 3: Problems

### 8. Pointer and struct problems · needs a decision
Practice tasks in Masalalar on pointers and structs, write and debug kinds, so students apply what the examples showed.
**Done when:** new topics appear on the Problems screen with problems from easy to harder, each reads its input with `scanf`, has at least two test cases, a correct solution in `checkSolution.test.ts`, and debug starter code that fails Check.
- [ ] Design it (spec): `/architect pointer and struct problems`

The decision: one topic or two (`pointers`, `structs`) in `ProblemTopic`, where they sit in `problemTopics`, and which problems make the first set.

## Routing

### 9. URL routing · done
Every section, problem and example has its own URL (`/problems/discount`, `/examples/bubble-sort`), so Back and Forward work and teachers can share a link to one problem.
**Done when:** loading `/problems/discount` fresh opens that problem; Back and Forward step through tabs and items; a reload keeps the code; PostHog sends a pageview per route.
*Updated 2026-11-29:* also, `/` is always the free form Playground with its own saved code (never redirected to the last problem), the Problems or Examples tab is selected while an item is open, and an unsolved last problem is offered by a closable "Continue" card on `/` (spec 0002, AC-3b, AC-4b, AC-6b to AC-6d, AC-7b).
- [x] Design it (spec): `/architect url routing`
- [x] Build it: `/develop url routing`
  - [x] Router, Vercel rewrite and route parser (AC-1, AC-9, AC-10)
  - [x] URL to store sync, `/` redirect, `activeTab` removed (AC-2, AC-3, AC-6, AC-7, AC-8, AC-15)
  - [x] Links for tabs, rows and cards; Random and All problems navigate (AC-4, AC-5, AC-12)
  - [x] Pageviews, title, canonical and sitemap (AC-11, AC-13, AC-14)
  - [x] Playground decoupled from the last opened item (AC-3b, AC-4b, AC-6b to AC-6d, AC-7b)
- [x] Verify it: `/check verify url routing`
- [x] Test it: `/test url routing`
spec [0002](../specs/0002-url-routing-sections-items.md) · code in `src/lib/routes.ts`, `src/lib/useRouteSync.ts`, `src/lib/useDocumentTitle.ts`, `src/App.tsx`

## Onboarding

### 10. First visit onboarding tour · done
A new student landing on the Playground gets a five step guided tour that lights up the editor, Run, the step buttons, the Variables and array area and the Problems tab, so "what is this, what do I get from it" is answered in the first seconds. Shown once per browser, skippable, and available again from the Learn page.
**Done when:** a fresh browser on `/` sees the tour; completing or skipping it and reloading shows nothing; clearing localStorage brings it back; deep links and returning students never see it; it works in both themes and on a 390px phone.
- [x] Design it (spec): `/architect first visit onboarding tour`
- [x] Build it: `/develop first visit onboarding tour`
  - [x] Tour store, seen flag, auto start and analytics event (AC-1, AC-3, AC-5, AC-6, AC-7, AC-15)
  - [x] Five steps, targets, copy in UZ, EN and RU (AC-2, AC-4, AC-13)
  - [x] Placement, scrolling, phone bottom sheet, missing target fallback (AC-10, AC-11, AC-12)
  - [x] Dialog, focus and motion rules, ending on leaving, Learn re-trigger button (AC-8, AC-9, AC-14, AC-16)
- [x] Verify it: `/check verify first visit onboarding tour`
- [x] Test it: `/test first visit onboarding tour`
spec [0003](../specs/0003-first-visit-onboarding-tour.md) · code in `src/store/tourStore.ts`, `src/features/playground/TourOverlay.tsx`, `src/features/playground/tourPlacement.ts`

### 11. Prerendering per route · in-progress
Every sitemap URL gets its own HTML file at build time, with its own title, description, canonical link and real text, so Telegram previews, Yandex and Google's first pass see each page as itself. In the browser, the app renders fresh over it with no loading flash. From spec 0002.
**Done when:** a crawler fetching `/problems/discount` without JS gets that problem's title, description, canonical, statement and code; the app takes over with no console errors on every route type; deep links behave as before on Vercel.
- [x] Design it (spec): `/architect prerender each route`
- [x] Build it: `/develop prerender each route`
  - [x] Node safe startup, page title and description functions (AC-1, AC-2)
  - [x] Build entry, sitemap driven prerender script, build script (AC-1, AC-3, AC-5, AC-6)
  - [x] Preloaded sections and fresh render in the browser, code as text in the prepared HTML (AC-3, AC-4)
  - [x] Preview serves route files like Vercel (AC-7)
- [x] Verify it: `/check verify prerender each route`
- [ ] Test it: `/test prerender each route`
spec [0004](../specs/0004-prerender-routes-for-crawlers.md) · code in `src/prerender.tsx`, `scripts/prerender/`, `src/lib/pageMeta.ts`, `src/lib/sections.ts`

## Deferred
Out of scope for this slice, kept so the plan stays honest. Each still raises a clear "not supported yet" error today.
- **Learn page section on pointers and structs**: what an arrow and an address mean · needs a decision
- **Pointers into arrays**: `&arr[i]`, `p + 1`, `p++`, an arrow landing on an array cell · needs a decision
- **Pointer to pointer and arrays of pointers**: `int **p`, `int *p[3]` · needs a decision
- **Heap memory**: `malloc` / `free` and a heap area in the view · needs a decision
- **Linked lists**: pointer fields (`struct Node *next`), chains of arrows · needs a decision
- **String literals through pointers**: `char *s = "text"` · needs a decision
- **More struct syntax**: `typedef struct`, `sizeof` on structs and pointers, designated initializers, `union`, `enum` · needs a decision
- **Function pointers** · needs a decision
- **Code saved per problem**: following a link never loses another problem's edits · from spec 0002 · needs a decision

## Legend

**The decision box.** Every feature carries exactly one, the sub task whose label ends with `(spec)`. Skills locate it by that `(spec)` suffix, never by an exact label. Every other box is an execution box and `/architect` never ticks one.

**Feature lifecycle**: the scope updates as a feature moves; each row is what it shows and who sets it:

| State | Set by | The feature shows |
|---|---|---|
| `planned` · needs a decision | `/scope` | one box: `Design it (spec): /architect <feature>` |
| `in-progress` (designed) | **`/architect` at spec capture** | `Design it` ticked; spec linked; `Build it: /develop <feature>` + **2 to 5 milestones**; the tier's closing boxes (`Verify it` Alpha+, `Test it` Beta+, `Review it` + `Document it` GA) |
| `in-progress` (building) | `/develop` | milestone sub boxes tick one by one; code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` + milestones ticked; `Verify it` ticked |
| `done` | **you, when you decide it is**; `/sync` reconciles | boxes you ran ticked, skipped ones marked skipped; at Beta, `/test` is the suggested point to call it done |

- **Next step** = the first unticked box (always a command or a tracked milestone).
- **needs a decision** = run `/architect` first; otherwise straight to `/develop`. The tag drops once the spec is captured.
- **Atomic build tasks live in the spec's `## Build plan`, not here**: the scope carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `existing` (before this workflow) and `dropped` (taken out of scope, kept for history).
- **Approach tag** beside a heading (e.g. `· Facade`) overrides the project default for that feature; no tag inherits it.
- **Workflow tier tag** beside a heading (e.g. `· GA`) sets that one feature's rigor; no tag inherits the default.
- **Workflow** (header line): **Prototype** = nothing after `/develop`; **Alpha** = `/check verify`; **Beta** = `/check verify` then `/test`; **GA** = adds a fresh model `/check review` then `/document`.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
