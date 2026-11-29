// Writes one HTML file per URL in public/sitemap.xml, after `vite build` (see the README here and
// docs/specs/0004-prerender-routes-for-crawlers.md). The sitemap is the one list of real URLs, and
// src/lib/routes.test.ts already checks it against the examples and problems, so the two can't drift apart.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const dist = join(root, 'dist')
// Where `vite build --ssr src/prerender.tsx` puts the Node copy of the app (package.json's build script).
const ssrDir = join(root, 'dist-prerender')

const started = performance.now()
const sitemap = await readFile(join(root, 'public', 'sitemap.xml'), 'utf8')
const paths = [...sitemap.matchAll(/<loc>https:\/\/livecode\.uz(\/[^<]*)<\/loc>/g)].map((match) => match[1])
if (paths.length === 0) throw new Error('public/sitemap.xml lists no https://livecode.uz URLs')

// Read before / overwrites it: every page starts from the client build's own index.html.
const template = await readFile(join(dist, 'index.html'), 'utf8')
if (!template.includes('<div id="root"></div>')) {
  throw new Error('dist/index.html is already prerendered. Run the whole `npm run build`, which builds it again first.')
}
const { renderNotFoundPage, renderPage } = await import(pathToFileURL(join(ssrDir, 'prerender.js')).href)

for (const path of paths) {
  const html = await renderPage(template, path)
  // /problems/discount -> dist/problems/discount/index.html, which Vercel and `vite preview` serve for that URL.
  const file = path === '/' ? join(dist, 'index.html') : join(dist, ...path.slice(1).split('/'), 'index.html')
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, html)
}

// Any other path gets this page with a 404 status: the app, which sends the visitor on, but no canonical link.
await writeFile(join(dist, '404.html'), renderNotFoundPage(template))

await rm(ssrDir, { recursive: true, force: true })
console.log(`Prerendered ${paths.length} pages in ${Math.round(performance.now() - started)} ms`)
