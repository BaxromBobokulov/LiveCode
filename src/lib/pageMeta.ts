import { fill } from '../i18n/formatPhrase'
import { translations } from '../i18n/translations'
import type { ExampleProgram } from '../engine/types'
import type { Locale } from '../store/settingsStore'
import { findExampleBySlug, findProblemBySlug, type Route } from './routes'

// What a page is called and how it is described, outside React, so the browser tab (useDocumentTitle) and the
// HTML the build writes for each URL (src/prerender.tsx, docs/specs/0004-prerender-routes-for-crawlers.md)
// always agree.

export const SITE_URL = 'https://livecode.uz'

/** A search result or link preview snippet stays readable up to about this many characters. */
const DESCRIPTION_MAX = 160

/** An example's title or tag in one language, falling back to the data's English text (like useTranslation's exampleText). */
function exampleText(example: ExampleProgram, field: 'title' | 'tag', locale: Locale): string {
  const strings: Record<string, string> = translations[locale]
  return strings[`example.${example.id}.${field}`] ?? example[field]
}

/**
 * "Discount · Problems · LiveCode" for an item, "Problems · LiveCode" for a section, the app's own title on /.
 * `isOwnCode`: the editor holds the student's own code instead of the open example, so it is "My code".
 */
export function pageTitle(route: Route, locale: Locale, isOwnCode = false): string {
  const t = (key: Parameters<typeof fill>[1]) => fill(translations[locale], key, {})
  if (route.kind === 'problem') {
    const problem = findProblemBySlug(route.slug)
    return [problem?.title[locale], t('nav.problems'), 'LiveCode'].filter(Boolean).join(' · ')
  }
  if (route.kind === 'example') {
    const example = findExampleBySlug(route.slug)
    const itemTitle = isOwnCode ? t('example.user.title') : example && exampleText(example, 'title', locale)
    return [itemTitle, t('nav.examples'), 'LiveCode'].filter(Boolean).join(' · ')
  }
  if (route.tab === 'playground') return t('app.title')
  return `${t(`nav.${route.tab}`)} · LiveCode`
}

// The home page's description is the one already in index.html; the sections have their own.
const HOME_DESCRIPTION =
  'See how your code runs, step by step: variables, arrays and explanations. Made for beginners, in Uzbek, Russian and English.'
const SECTION_DESCRIPTIONS = {
  examples:
    'Ready made C programs (loops, arrays, conditions, functions) you can run one line at a time, watching every variable change.',
  problems:
    'C practice problems for beginners: write a program, or find the mistake in one, then check it. Step through your code to see why it works.',
  learn: 'How LiveCode works: run C code step by step and see the current line, variables, arrays, loops and output.',
}

/** Cuts text to DESCRIPTION_MAX characters at a word, with an ellipsis when something was cut. */
function shorten(text: string): string {
  if (text.length <= DESCRIPTION_MAX) return text
  const cut = text.slice(0, DESCRIPTION_MAX - 1)
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '') + '…'
}

/**
 * The meta description for a page, in English (the language index.html's description already uses): a problem's
 * first paragraph, a sentence naming an example, or a fixed line for a section.
 */
export function pageDescription(route: Route): string {
  if (route.kind === 'problem') {
    const problem = findProblemBySlug(route.slug)
    if (!problem) return HOME_DESCRIPTION
    const firstParagraph = problem.statement.en.split('\n\n')[0].replaceAll('`', '')
    return shorten(firstParagraph)
  }
  if (route.kind === 'example') {
    const example = findExampleBySlug(route.slug)
    if (!example) return HOME_DESCRIPTION
    return shorten(
      `${exampleText(example, 'title', 'en')}: a C example (${exampleText(example, 'tag', 'en')}) you can run one line at a time on LiveCode, watching every variable and array change.`,
    )
  }
  if (route.tab === 'playground') return HOME_DESCRIPTION
  return SECTION_DESCRIPTIONS[route.tab]
}

