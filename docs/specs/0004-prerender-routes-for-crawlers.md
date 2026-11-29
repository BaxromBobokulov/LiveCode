# 0004. Prerender every route at build time for crawlers and link previews

**Date**: 2026-11-29
**Status**: In Progress

## Summary

Every URL on the site now gets its own ready HTML file at build time, with that page's title, description, canonical link (the address search engines should index) and real text. Telegram's preview bot, Yandex and Google's first pass never run JavaScript, so until now they saw the same empty home page for every link. The build renders the real app once per sitemap URL with React's own server renderer, which is already installed, so there is no new dependency. In the browser, React renders the app fresh over that HTML, after first downloading the page's section, so the visitor never sees a loading screen in between.

## Context

LiveCode is a client side single page app. Before this change Vercel served one `index.html` for every route: an empty `<div id="root">`, the home page's title and description, and a canonical link and `og:url` both pointing at `https://livecode.uz/`. The app fixed the title and canonical at runtime (spec 0002), but only for clients that run JavaScript. Telegram is the main way LiveCode spreads, and its preview bot doesn't run JS, so a shared link to `/problems/discount` showed the generic home card. Yandex (widely used in Uzbekistan) flagged the pages as having little text. Spec 0001 and spec 0002 both left "decide on prerendering" as a follow up, and the scope listed it as deferred.

Forces: `AGENTS.md` asks for simple, readable code and approval before any new npm package. The site deploys on Vercel, whose build machines have no Chromium. The sitemap (`public/sitemap.xml`, 26 URLs) is written by hand, and `src/lib/routes.test.ts` checks it against the examples and problems. Sections are lazy loaded chunks (`React.lazy`), split so the editor isn't downloaded on every page. The app's first render depends on things only the browser knows: the saved or browser language, saved code, the onboarding tour state (spec 0003) and the theme.

## Requirements

**User stories**:
- As someone sharing a problem link in Telegram, I want the preview to name that problem and describe it, so people know what they will open.
- As Yandex or Google (before rendering JS), I want each URL to carry its own title, description, canonical link and real text, so each page is indexed as itself.
- As a student opening any link, I want the app to start exactly as before, with no loading flash and no errors.

**Acceptance criteria**:
- **AC-1**: For every URL in `public/sitemap.xml`, the built site serves a distinct HTML file whose `<title>`, `og:title`, `<link rel="canonical">` and `og:url` name that page (Uzbek title in the same format as the browser tab; URL `https://livecode.uz` + path).
- **AC-2**: Each of those files has its own English `description` and `og:description`, at most 160 characters: a problem's first statement paragraph (backticks removed), a sentence naming an example and its topic, a fixed line per section, and the existing home description on `/`.
- **AC-3**: Each file's `#root` holds the real app markup for that route in Uzbek: header and tabs, plus the section's content (a problem's badges, statement and starter code; an example's title, first step and code; the Examples cards with their code; the Problems list; the Learn text). No loading text, no hidden element revealed by a script, nothing carried over from a page rendered earlier (such as the resume card).
- **AC-4**: In the browser, React takes over each prerendered page with no console errors or warnings, never shows the section loading fallback, and never leaves `#root` empty. The result is the same interactive app as before: saved language, theme and code apply, the tour starts by itself only on `/` for a new browser, and deep links still skip it.
- **AC-5**: The list of prerendered URLs is read from `public/sitemap.xml`, so the two cannot drift. A path that isn't in its tidy form, or a template missing an expected tag, fails the build with a clear message.
- **AC-6**: `npm run build` does everything (no extra command, nothing to install on Vercel), and the prerender step adds a few seconds at most. Unknown paths still get the SPA fallback (spec 0002, AC-10), and static files are served as before.
- **AC-7**: `npm run preview` serves `dist/<path>/index.html` for `/<path>`, the way Vercel does, so prerendering can be checked locally.

## Options considered

### Option 1: Build time render with `react-dom/server`, already installed

A second Vite build (`vite build --ssr`) of a small entry, `src/prerender.tsx`, which renders `<App />` inside react-router's `StaticRouter` with React's `prerender` and writes the result into the built `index.html`. A Node script loops over the sitemap.

**Pros**: no new dependency; runs on Vercel as is; fast; renders the same components the browser renders, so content can't drift.
**Cons**: the app's startup code must be safe to run in Node (no `window`); a little glue for zustand and lazy sections.

### Option 2: Snapshot the running app with Playwright and Chromium

Serve the build, open each URL in headless Chromium, save the DOM. The same tool made `og-image.png`, but that ran once on a laptop.

**Pros**: no Node safety work; captures exactly what a browser shows.
**Cons**: needs `playwright` as a devDependency and a large browser download on every Vercel deploy; slower and more fragile. The snapshot also captures browser specific state (language, theme, tour), which then has to be scrubbed.

### Option 3: `vite-react-ssg` (or `vite-ssg`, which targets Vue)

A static site generator plugin for Vite.

**Pros**: built for this job.
**Cons**: a new dependency; it wants to own the router setup (data router style routes), which fights this app's `BrowserRouter` plus `lazy()` design and `AGENTS.md`'s declarative mode only routing.

## Decision

**Chosen option**: Option 1: build time render with `react-dom/server`.

The build renders the real App for every sitemap URL in Node and writes `dist/<path>/index.html`. In the browser, React renders fresh over it (`createRoot`, not `hydrateRoot`) after preloading the route's section.

## Rationale

The deploy target settles the tool question: Vercel builds have no browser, so Option 2 means shipping Chromium into every deploy for 26 pages. `react-dom/server` and `StaticRouter` are already installed, which matches this project's habit of a small custom script over a new dependency (the og-image script, the hand written sitemap). Rendering the real `<App />` instead of a separate SEO template means the crawler text is the product's own text, with no second page to keep in step.

The takeover choice is the subtle one. True hydration requires the browser's first render to match the server's HTML exactly, but here the first render depends on the saved language (or browser language), saved code, the tour and the resume card. Matching would mean every store renders defaults first and switches after mount, which touches every store, and non Uzbek visitors would see Uzbek text switch anyway. A fresh render can't produce a hydration mismatch by construction. The only risk it carries is a flash of the loading fallback while the section's lazy chunk loads, and preloading that chunk before React starts removes it.

## Feature design

**Build pipeline** (`package.json` `build`): `tsc -b` → `vite build` (client, unchanged) → `vite build --ssr src/prerender.tsx --outDir dist-prerender` → `node scripts/prerender/prerender.mjs`. The script reads the `<loc>` paths from `public/sitemap.xml`, reads `dist/index.html` once as the template, calls `renderPage(template, path)` for each path, writes `dist/index.html` for `/` and `dist/<path>/index.html` otherwise, then deletes `dist-prerender/` (git ignored). See `scripts/prerender/README.md`.

**`src/prerender.tsx` → `renderPage(template, path)`**:
1. Resets the playground store to its startup state (a copy taken at import), then opens the route's item with the store's own actions (`loadProblem`, `loadExample`, `openPlayground`), as `useRouteSync`'s layout effect would in the browser.
2. Copies that state into the object zustand's `getInitialState()` returns, because on the server React reads a store's initial state (the server snapshot), not its current one. Build only.
3. Awaits `preloadSection(route.tab)`, then renders `<StrictMode><StaticRouter location={path}><App/></StaticRouter></StrictMode>` with `prerender` from `react-dom/static` and `progressiveChunkSize: Infinity`. Without the preload, the section suspends and React writes the loading text in place. Without the size limit, React moves a large finished boundary into a hidden element revealed by a script, which bots don't run.
4. Replaces `<title>`, canonical `href`, `og:url`, `og:title`, `description` and `og:description` in the template (escaped, with function replacements so a `$` stays literal), and puts the app HTML inside `<div id="root">`. It throws if a tag is missing or the path isn't tidy.

**Node safety**: `settingsStore` skips `window`, `matchMedia` and `document` when there is no `window`, and starts in light theme and Uzbek, the same as the static head. `tourStore` and `playgroundStore` were already guarded. `src/lib/isPrerender.ts` marks the Node render; there `EditorPanel` and the Examples cards render `StaticCode` (a `<pre>` in the editor's colors) instead of CodeMirror, which only draws itself in the browser. That puts the C code in the HTML. The browser never takes this branch.

**Lazy sections** (`src/lib/sections.ts`): each section is `lazySection(load)`, which returns the `lazy()` component plus `preload()`. After `preload()`, the `lazy()` factory returns a thenable that resolves synchronously, so React 19.3 (which suspends on any pending promise, even one that resolves a microtask later) reads the module during the first render. Code splitting is unchanged: each section is still its own chunk, and only the current route's chunk is fetched before React starts.

**Browser start** (`src/main.tsx`): `preloadSection(parseRoute(location.pathname).route.tab)`, then `createRoot(root).render(...)` whether the preload succeeded or not (on failure, `lazy()` retries the import). React's first commit replaces the prepared markup in one step.

**Value sourcing**:
| Action | Value | Source |
|---|---|---|
| Page title (HTML and tab) | "Item · Section · LiveCode", app title on `/` | `pageTitle(route, locale)` in `src/lib/pageMeta.ts`, from `translations` and the problem/example data; the build uses `'uz'`, `useDocumentTitle` the current locale |
| Description | English, ≤160 chars | `pageDescription(route)` in `src/lib/pageMeta.ts`: problem `statement.en` first paragraph; example title and tag from `translations.en`; fixed section lines; home line copied from `index.html` |
| Canonical, `og:url` | `https://livecode.uz` + path | `SITE_URL` in `pageMeta.ts` + the sitemap path |
| URL list | 26 paths | `public/sitemap.xml` (checked by `routes.test.ts`) |
| Body language | Uzbek | `settingsStore` default when there is no `window` |

**Key invariants**: the sitemap is the only list of prerendered URLs; the title logic exists once (`pageTitle`), used by both the build and the tab; prerendered pages never contain browser state; the browser's first render never shows `SectionLoading` for the first route.

**Security model**: static public content only; no secrets, no user data. Analytics never start during the build (they start in an effect).

**Critical test scenarios**:
- `/problems/discount` HTML has its title, description, canonical, statement and starter code, no loading text, no reveal script, verifies **AC-1**, **AC-2**, **AC-3** (`src/prerender.test.ts`)
- Rendering `/problems/discount` then `/` or `/examples/sum` shows nothing from the first page, verifies **AC-3**
- Every sitemap page has a unique title and a unique description of at most 160 characters, verifies **AC-1**, **AC-2**, **AC-5** (`src/lib/pageMeta.test.ts`)
- An untidy path throws, verifies **AC-5**
- Headless Chrome on a problem, an example, Examples, Problems, Learn and `/`, fresh profile and a saved `ru` or `en` locale: no console errors or exceptions, fallback never seen, `#root` never empty, CodeMirror present, tour only on `/`, verifies **AC-4** (checked by hand for this change, see Follow-up)

## Build plan

1. Make `settingsStore` start safely in Node (Uzbek, light, no DOM writes), satisfies **AC-3**
2. Add `src/lib/pageMeta.ts` (`pageTitle`, `pageDescription`, `SITE_URL`) and switch `useDocumentTitle` to `pageTitle`, satisfies **AC-1**, **AC-2**
3. Add `src/lib/sections.ts` (`lazySection`, `preloadSection`); `App.tsx` uses it; `main.tsx` preloads, then renders, satisfies **AC-4**
4. Add `src/prerender.tsx` (`renderPage`) and `scripts/prerender/prerender.mjs` + README; extend the `build` script; ignore `dist-prerender`, satisfies **AC-1**, **AC-3**, **AC-5**, **AC-6**
5. Add `StaticCode` and `isPrerender`; use them in `EditorPanel` and `ExamplesScreen`, satisfies **AC-3**
6. Add the preview middleware in `vite.config.ts`, satisfies **AC-7**
7. Tests: `src/lib/pageMeta.test.ts`, `src/prerender.test.ts`, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-5**

## Consequences

**Positive**:
- Telegram previews and JS free crawlers see each page's own title, description, canonical and 70 to 600 words of real text (home 152, a problem about 210, the Problems list about 600, previously 0).
- Visitors on a slow network see the real page, in Uzbek, as soon as the HTML and CSS arrive, instead of a blank screen.
- `pageTitle` makes the title one function instead of hook only logic.

**Negative / tradeoffs**:
- Build time: the SSR build takes about 0.2s and prerendering about 2.6s (about 1.3s of that is loading the app into Node, plus about 0.35s for the first render, then about 25ms per page). Total build: 18.6 to 19.8s before and 18.1 to 20.5s after over three warm runs each on this machine. The noise from `tsc` is larger than the added time.
- A visitor whose language isn't Uzbek sees the Uzbek prepared page until JS runs, then their language. Before this change they saw a blank page.
- The step explanation box is blank in the prepared HTML: framer-motion writes its starting `opacity: 0` into the markup. The text is in the HTML for crawlers.
- Two small build only branches (`isPrerender` in two components, and the zustand initial state copy) that readers must understand.
- A new example or problem still needs its sitemap line (the routes test enforces it); prerendering then follows automatically.

**Neutral**:
- `/problems/Discount` (capitals) has no file on Vercel's case sensitive file system, so it gets the SPA fallback (home HTML) and the client redirects it, as before.
- `og:image` stays the one site wide card; per page images are a separate decision.

## Follow-up

- [ ] After deploying, `curl` a few deep URLs on livecode.uz (no trailing slash) to confirm Vercel serves `dist/<path>/index.html` and not the rewrite fallback.
- [ ] Send a problem link to @WebpageBot in Telegram to refresh the cached preview; resubmit the sitemap in Yandex Webmaster.
- [ ] Optional: turn the headless Chrome takeover check (console errors, no fallback, no empty root) into a repeatable script if browser checks become part of `/check verify`.
- [ ] Spec 0001 (AC-4, static canonical) and spec 0002 ("Telegram previews of deep links stay generic") are now stale on those points; `/sync` should flag them.
