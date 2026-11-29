import { describe, expect, it } from 'vitest'
import { renderNotFoundPage, renderPage } from './prerender'

// The HTML the build writes for a page (docs/specs/0004-prerender-routes-for-crawlers.md). Runs in Node like
// the build does: no window, so the app renders its Uzbek defaults.

// The tags renderPage fills in, shaped like index.html's (the description spans lines there).
const template = `<html lang="uz"><head>
<title>LiveCode — Kodni vizual o'rganish platformasi</title>
<link rel="canonical" href="https://livecode.uz/" />
<meta
  name="description"
  content="See how your code runs, step by step."
/>
<meta property="og:title" content="LiveCode — Kodni vizual o'rganish platformasi" />
<meta property="og:description" content="See how your code runs, step by step." />
<meta property="og:url" content="https://livecode.uz/" />
</head><body><div id="root"></div></body></html>`

/** The visible text inside #root: tags removed, the entities React writes decoded. */
function bodyText(html: string): string {
  const root = html.slice(html.indexOf('<div id="root">'))
  return root
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
}

describe('renderPage', () => {
  it("writes a problem's own title, description and canonical link (AC-1, AC-2)", async () => {
    const html = await renderPage(template, '/problems/discount')
    expect(html).toContain('<title>Chegirma · Masalalar · LiveCode</title>')
    expect(html).toContain('<link rel="canonical" href="https://livecode.uz/problems/discount" />')
    expect(html).toContain('<meta property="og:url" content="https://livecode.uz/problems/discount" />')
    expect(html).toContain('<meta property="og:title" content="Chegirma · Masalalar · LiveCode" />')
    expect(html).toMatch(/name="description"\s+content="The program reads the price of an item/)
    expect(html).toMatch(/property="og:description" content="The program reads the price of an item/)
  })

  it("puts the problem's statement and code in the page, not the loading text (AC-3)", async () => {
    const text = bodyText(await renderPage(template, '/problems/discount'))
    expect(text).toContain("Dastur scanf bilan mahsulot narxini, butun son price ni o'qiydi.")
    expect(text).toContain('if (price > 100);')
    expect(text).not.toContain('Yuklanmoqda')
  })

  it("puts an example's title and code in the page (AC-3)", async () => {
    const text = bodyText(await renderPage(template, '/examples/bubble-sort'))
    expect(text).toContain('Pufakchali saralash')
    expect(text).toContain('#include <stdio.h>')
  })

  it("shows each example card's code on the Examples page (AC-3)", async () => {
    const text = bodyText(await renderPage(template, '/examples'))
    expect(text).toContain('int arr[5] = {4, 8, 15, 16, 23};')
  })

  it('writes the section in place, with no script to reveal it (AC-3)', async () => {
    const html = await renderPage(template, '/learn')
    expect(html).not.toContain('<script')
    expect(html).not.toMatch(/<div hidden/)
    expect(bodyText(html)).toContain("O'rganish")
  })

  it('opens each page on its own item, even after another page was rendered (AC-3)', async () => {
    await renderPage(template, '/problems/discount')
    const text = bodyText(await renderPage(template, '/examples/sum'))
    expect(text).toContain("Massiv elementlari yig'indisi")
    expect(text).not.toContain('Chegirma')
  })

  it('starts each page from a new browser: / never offers to resume a problem rendered before it (AC-3)', async () => {
    await renderPage(template, '/problems/discount')
    const text = bodyText(await renderPage(template, '/'))
    expect(text).not.toContain('masalasini yechayotgan edingiz')
    expect(text).toContain("Massiv elementlari yig'indisi")
  })

  it('refuses a path that is not in its tidy form (AC-5)', async () => {
    await expect(renderPage(template, '/problems/Discount')).rejects.toThrow('not a tidy path')
  })

  // Each tag renderPage fills in, and the pattern that removes it from the template.
  it.each([
    ['<title>', /<title>[^<]*<\/title>/],
    ['<link rel="canonical">', /<link rel="canonical"[^>]*>/],
    ['<meta name="description">', /<meta\s+name="description"[^>]*>/],
    ['<meta property="og:title">', /<meta property="og:title"[^>]*>/],
    ['<meta property="og:description">', /<meta property="og:description"[^>]*>/],
    ['<meta property="og:url">', /<meta property="og:url"[^>]*>/],
    ['empty <div id="root">', /<div id="root"><\/div>/],
  ])('fails the build, naming the tag, when the template has no %s (AC-5)', async (tag, pattern) => {
    expect(template).toMatch(pattern)
    const broken = template.replace(pattern, '')
    await expect(renderPage(broken, '/learn')).rejects.toThrow(`index.html has no ${tag}`)
  })
})

describe('renderNotFoundPage', () => {
  const html = renderNotFoundPage(template)

  it('does not claim to be the home page: no canonical link, no og:url, and noindex', () => {
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('og:url')
    expect(html).toContain('<meta name="robots" content="noindex" />')
  })

  it('keeps the app with an empty #root, so the browser still opens it and sends the visitor on', () => {
    expect(html).toContain('<div id="root"></div>')
    expect(html).toContain('<title>')
  })

  it.each([
    ['<link rel="canonical">', /<link rel="canonical"[^>]*>/],
    ['<meta property="og:url">', /<meta property="og:url"[^>]*>/],
    ['empty <div id="root">', /<div id="root"><\/div>/],
  ])('fails the build, naming the tag, when the template has no %s', (tag, pattern) => {
    expect(() => renderNotFoundPage(template.replace(pattern, ''))).toThrow(`index.html has no ${tag}`)
  })
})
