# Prerender

`npm run build` writes a ready HTML file for every URL in `public/sitemap.xml`, so link preview bots (Telegram) and
crawlers that don't run JavaScript (Yandex, Google's first pass) see each page's own title, description, canonical
link and text. See `docs/specs/0004-prerender-routes-for-crawlers.md`.

How it works, in the order the build script runs it:

1. `vite build` builds the app as usual into `dist/`.
2. `vite build --ssr src/prerender.tsx --outDir dist-prerender` builds a Node copy of the app.
3. `node scripts/prerender/prerender.mjs` renders each sitemap URL with React's `prerender` and writes
   `dist/<path>/index.html` (`dist/index.html` for `/`), plus `dist/404.html`, then deletes `dist-prerender/`.

Vercel serves `dist/<path>/index.html` for `/<path>` (a path ending in `/` is redirected there, `trailingSlash`
in `vercel.json`) and `dist/404.html`, with a 404 status, for any path that has no file. There is no catch all
rewrite to `index.html`: with one, Vercel never serves `404.html`. `npm run preview` does the same
(`vite.config.ts`).

`404.html` is the app with an empty `#root`, `noindex` and no canonical link: a visitor is still sent on to the
nearest real page, but a crawler sees a missing page, not a copy of the home page.

In the browser, `src/main.tsx` renders the app over that HTML (a fresh render, not hydration).

A new example or problem needs no change here: add its URL to `public/sitemap.xml` (the routes test asks for it).
