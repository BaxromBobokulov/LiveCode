import { StrictMode } from 'react'
import { prerender } from 'react-dom/static'
import { StaticRouter } from 'react-router'
import App from './App'
import { pageDescription, pageTitle, SITE_URL } from './lib/pageMeta'
import { findExampleBySlug, findProblemBySlug, parseRoute } from './lib/routes'
import { preloadSection } from './lib/sections'
import { usePlaygroundStore } from './store/playgroundStore'

// The build's second entry (see scripts/prerender/prerender.mjs and docs/specs/0004-prerender-routes-for-crawlers.md).
// It runs in Node once per URL in public/sitemap.xml and returns that page's HTML: the built index.html with the
// page's own title, description and canonical link, and the real app rendered inside #root. Telegram's preview
// bot and Yandex don't run JavaScript, so this HTML is all they see. In the browser, main.tsx renders over it.

/** Makes text safe inside an HTML attribute or element. */
function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

/** Replaces the content="..." of the one meta tag matching `selector` (e.g. 'name="description"'). */
function setMetaContent(html: string, selector: string, content: string): string {
  const pattern = new RegExp(`(<meta\\s+${selector}\\s+content=")[^"]*(")`)
  if (!pattern.test(html)) throw new Error(`index.html has no <meta ${selector}>`)
  // A function, not a '$1...' string, so a $ in the text is kept as is.
  return html.replace(pattern, (_, before: string, after: string) => before + escapeHtml(content) + after)
}

// The Playground's state at startup in a new browser. Every page starts from it, so nothing one page opened
// (like the last problem, which the Playground offers to resume) shows on the next one.
const startState = { ...usePlaygroundStore.getState() }

/** Opens the page's item in the store, as useRouteSync does in the browser (its layout effect doesn't run here). */
function openRoute(path: string) {
  const { route } = parseRoute(path)
  usePlaygroundStore.setState(startState, true)
  const store = usePlaygroundStore.getState()
  if (route.kind === 'problem') store.loadProblem(findProblemBySlug(route.slug)!.id)
  else if (route.kind === 'example') store.loadExample(findExampleBySlug(route.slug)!.id)
  else store.openPlayground()
  // On the server, React reads each store's initial state (zustand's server snapshot), not its current one,
  // so the state just opened is copied into that initial state object. This only ever runs in the build.
  Object.assign(usePlaygroundStore.getInitialState(), usePlaygroundStore.getState())
  return route
}

/** Reads a web stream of UTF-8 bytes into one string. */
async function streamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  let text = ''
  const decoder = new TextDecoder()
  for await (const chunk of stream) text += decoder.decode(chunk, { stream: true })
  return text + decoder.decode()
}

/**
 * The finished HTML for `path` (a tidy path from the sitemap, like /problems/discount), built from `template`,
 * the client build's index.html. Always in Uzbek, like the static head: the description stays in English.
 */
export async function renderPage(template: string, path: string): Promise<string> {
  const route = openRoute(path)
  if (parseRoute(path).redirect !== null) throw new Error(`${path} is not a tidy path (see src/lib/routes.ts)`)

  // Loaded first, like main.tsx does, so the section renders in place. Left to suspend, React would write the
  // loading text in its spot and the section into a hidden element that only a script reveals.
  await preloadSection(route.tab)
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouter location={path}>
        <App />
      </StaticRouter>
    </StrictMode>,
    // React moves a big finished section out of line, into a hidden element a script reveals. No limit keeps
    // it in place, where crawlers that don't run scripts read it.
    { progressiveChunkSize: Infinity },
  )
  const appHtml = await streamToString(prelude)

  const title = escapeHtml(pageTitle(route, 'uz'))
  const url = escapeHtml(SITE_URL + path)
  const description = pageDescription(route)

  let html = template
  if (!/<title>[^<]*<\/title>/.test(html)) throw new Error('index.html has no <title>')
  if (!/<link rel="canonical" href="[^"]*"/.test(html)) throw new Error('index.html has no <link rel="canonical">')
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, (_, before: string, after: string) => before + url + after)
  html = setMetaContent(html, 'property="og:url"', SITE_URL + path)
  html = setMetaContent(html, 'property="og:title"', pageTitle(route, 'uz'))
  html = setMetaContent(html, 'name="description"', description)
  html = setMetaContent(html, 'property="og:description"', description)
  if (!html.includes('<div id="root"></div>')) throw new Error('index.html has no empty <div id="root">')
  return html.replace('<div id="root"></div>', () => `<div id="root">${appHtml}</div>`)
}

const CANONICAL_TAG = /\s*<link rel="canonical" href="[^"]*"\s*\/?>/
const OG_URL_TAG = /\s*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/

/**
 * The HTML Vercel sends, with a 404 status, for any path that has no file (dist/404.html). It is the app with an
 * empty #root, so in the browser the app still opens and sends the visitor on to the nearest real page, as before.
 * For a crawler it is a missing page: no canonical link or og:url claiming to be the home page, and noindex.
 */
export function renderNotFoundPage(template: string): string {
  if (!CANONICAL_TAG.test(template)) throw new Error('index.html has no <link rel="canonical">')
  if (!OG_URL_TAG.test(template)) throw new Error('index.html has no <meta property="og:url">')
  if (!template.includes('<div id="root"></div>')) throw new Error('index.html has no empty <div id="root">')
  if (!template.includes('</title>')) throw new Error('index.html has no <title>')
  return template
    .replace(CANONICAL_TAG, '')
    .replace(OG_URL_TAG, '')
    .replace('</title>', () => '</title>\n    <meta name="robots" content="noindex" />')
}
