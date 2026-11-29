import { lazy, type ComponentType } from 'react'
import type { TabId } from './routes'

// Each section is its own JS file, downloaded the first time it is shown, so opening one page
// doesn't download the code of the others. The code editor (CodeMirror) is only in the
// Playground's and Examples' files (see vite.config.ts). App.tsx shows them.
//
// The build also writes each page's HTML ahead of time (scripts/prerender, docs/specs/0004-prerender-routes-for-crawlers.md),
// so the page is readable before any JS runs. main.tsx downloads the first section's file before React starts
// (preloadSection), and lazySection then hands that file to React straight away, so React's first render
// replaces the prepared HTML with the real section and never shows SectionLoading in between.
function lazySection<T extends ComponentType>(load: () => Promise<{ default: T }>) {
  let loaded: { default: T } | null = null
  const Component = lazy(() => {
    if (loaded === null) return load()
    // A thenable that calls back at once: React reads the module during this render instead of waiting a tick
    // for a promise (which would show the loading fallback for a frame).
    const module = loaded
    return { then: (resolve: (value: { default: T }) => void) => resolve(module) } as Promise<{ default: T }>
  })
  const preload = async () => {
    loaded = await load()
  }
  return { Component, preload }
}

export const sections = {
  playground: lazySection(() => import('../features/playground/PlaygroundScreen')),
  examples: lazySection(() => import('../features/examples/ExamplesScreen')),
  problems: lazySection(() => import('../features/problems/ProblemsScreen')),
  learn: lazySection(() => import('../features/learn/LearnScreen')),
}

/** Downloads a section's file, so the first render can show it at once (see lazySection). */
export function preloadSection(tab: TabId): Promise<void> {
  return sections[tab].preload()
}
