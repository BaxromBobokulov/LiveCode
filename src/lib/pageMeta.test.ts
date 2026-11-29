import { describe, expect, it } from 'vitest'
import sitemap from '../../public/sitemap.xml?raw'
import { pageDescription, pageTitle } from './pageMeta'
import { parseRoute } from './routes'

// Each page's own title and description (docs/specs/0004-prerender-routes-for-crawlers.md, AC-1, AC-2).

const route = (path: string) => parseRoute(path).route
const sitemapPaths = [...sitemap.matchAll(/<loc>https:\/\/livecode\.uz(.*?)<\/loc>/g)].map((match) => match[1])

describe('pageTitle', () => {
  it('names the item, then its section, in Uzbek', () => {
    expect(pageTitle(route('/problems/discount'), 'uz')).toBe('Chegirma · Masalalar · LiveCode')
    expect(pageTitle(route('/examples/sum'), 'uz')).toBe("Massiv elementlari yig'indisi · Misollar · LiveCode")
    expect(pageTitle(route('/learn'), 'uz')).toBe("O'rganish · LiveCode")
  })

  it("uses the app's title on /, the same text as index.html", () => {
    expect(pageTitle(route('/'), 'uz')).toBe("LiveCode — Kodni vizual o'rganish platformasi")
  })

  it('follows the language, and says "My code" for an edited example', () => {
    expect(pageTitle(route('/problems/discount'), 'en')).toBe('Discount · Problems · LiveCode')
    expect(pageTitle(route('/examples/sum'), 'en', true)).toBe('My code · Examples · LiveCode')
  })
})

describe('pageDescription', () => {
  it("is a problem's first paragraph, without the code backticks", () => {
    expect(pageDescription(route('/problems/discount'))).toBe(
      'The program reads the price of an item, a whole number price, with scanf. If the price is more than 100, the shop gives a discount of 10; otherwise the price…',
    )
  })

  it('names an example and its topic', () => {
    expect(pageDescription(route('/examples/sum'))).toMatch(/^Sum of Array Elements: a C example \(Arrays\)/)
  })

  it("keeps index.html's description on /", () => {
    expect(pageDescription(route('/'))).toMatch(/^See how your code runs, step by step/)
  })

  it('gives every sitemap page its own title and a description of at most 160 characters', () => {
    const titles = sitemapPaths.map((path) => pageTitle(route(path), 'uz'))
    const descriptions = sitemapPaths.map((path) => pageDescription(route(path)))
    expect(new Set(titles).size).toBe(sitemapPaths.length)
    expect(new Set(descriptions).size).toBe(sitemapPaths.length)
    for (const description of descriptions) expect(description.length).toBeLessThanOrEqual(160)
  })
})
