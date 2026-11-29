// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { translations } from '../i18n/translations'
import { usePlaygroundStore } from '../store/playgroundStore'
import { useSettingsStore } from '../store/settingsStore'
import { parseRoute } from './routes'
import { useDocumentTitle } from './useDocumentTitle'

// jsdom has no matchMedia; settingsStore reads it on import to pick the theme.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
})

// The tab title and canonical link per route (AC-13, AC-14 in docs/specs/0002-url-routing-sections-items.md).

function Probe({ path }: { path: string }) {
  useDocumentTitle(parseRoute(path).route)
  return null
}

function renderAt(path: string) {
  render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Probe, { path })))
}

const canonical = () => document.querySelector('link[rel="canonical"]')!.getAttribute('href')

beforeEach(() => {
  // index.html ships one static canonical link; the hook points it at the current page.
  document.head.innerHTML = '<link rel="canonical" href="https://livecode.uz/" />'
  act(() => useSettingsStore.setState({ locale: 'en' }))
})

afterEach(cleanup)

describe('useDocumentTitle', () => {
  it('uses the app title on / (AC-13)', () => {
    renderAt('/')
    expect(document.title).toBe(translations.en['app.title'])
  })

  it('names the section on a section URL (AC-13)', () => {
    renderAt('/problems')
    expect(document.title).toBe('Problems · LiveCode')
  })

  it('names Learn on /learn (AC-13)', () => {
    renderAt('/learn')
    expect(document.title).toBe('Learn · LiveCode')
  })

  it('names the problem and its list section on a problem URL, not the Playground (AC-13)', () => {
    renderAt('/problems/discount')
    expect(document.title).toBe('Discount · Problems · LiveCode')
  })

  it('names the example and its list section on an example URL (AC-13)', () => {
    renderAt('/examples/bubble-sort')
    expect(document.title).toBe('Bubble Sort · Examples · LiveCode')
  })

  it('says "My code" once the loaded example is edited, and its name again when the edit is undone', () => {
    act(() => usePlaygroundStore.getState().loadExample('bubbleSort'))
    const exampleCode = usePlaygroundStore.getState().code
    renderAt('/examples/bubble-sort')
    expect(document.title).toBe('Bubble Sort · Examples · LiveCode')

    act(() => usePlaygroundStore.getState().setCode(exampleCode + ' // mine'))
    expect(document.title).toBe('My code · Examples · LiveCode')

    act(() => useSettingsStore.setState({ locale: 'uz' }))
    expect(document.title).toBe('Mening kodim · Misollar · LiveCode')

    act(() => usePlaygroundStore.getState().setCode(exampleCode))
    expect(document.title).not.toContain('Mening kodim')
  })

  it('follows the UI language (AC-13)', () => {
    renderAt('/problems/discount')
    act(() => useSettingsStore.setState({ locale: 'uz' }))
    expect(document.title).toBe('Chegirma · Masalalar · LiveCode')

    act(() => useSettingsStore.setState({ locale: 'ru' }))
    expect(document.title).toBe('Скидка · Задачи · LiveCode')
  })

  it('points the canonical link at the current page (AC-14)', () => {
    renderAt('/problems/discount')
    expect(canonical()).toBe('https://livecode.uz/problems/discount')
  })

  it('keeps the home canonical on / (AC-14)', () => {
    renderAt('/')
    expect(canonical()).toBe('https://livecode.uz/')
  })

  it('does nothing to the canonical when the page has none', () => {
    document.head.innerHTML = ''
    renderAt('/learn')
    expect(document.querySelector('link[rel="canonical"]')).toBeNull()
    expect(document.title).toBe('Learn · LiveCode')
  })
})
