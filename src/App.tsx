import { MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect, useRef } from 'react'
import GameLink from './components/GameLink'
import LanguageSwitcher from './components/LanguageSwitcher'
import LogoMark from './components/LogoMark'
import Tabs from './components/Tabs'
import ThemeToggle from './components/ThemeToggle'
import { useTranslation } from './i18n/useTranslation'
import { initAnalytics } from './lib/analytics'
import { playgroundPath, sectionPath, type TabId } from './lib/routes'
import { useDocumentTitle } from './lib/useDocumentTitle'
import { useRouteSync } from './lib/useRouteSync'
import { usePlaygroundStore } from './store/playgroundStore'
import { useTourStore } from './store/tourStore'

// Each section is its own JS file, downloaded the first time it is shown, so opening one page
// doesn't download the code of the others. The code editor (CodeMirror) is only in the
// Playground's and Examples' files (see vite.config.ts).
const PlaygroundScreen = lazy(() => import('./features/playground/PlaygroundScreen'))
const ExamplesScreen = lazy(() => import('./features/examples/ExamplesScreen'))
const ProblemsScreen = lazy(() => import('./features/problems/ProblemsScreen'))
const LearnScreen = lazy(() => import('./features/learn/LearnScreen'))

// Shown in place of a section while its file downloads (usually a moment, longer on a slow network).
function SectionLoading() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 rounded-panel border border-border bg-panel text-textMuted"
    >
      <LogoMark className="size-10 text-accentText" />
      <p className="text-sm">{t('app.loading')}</p>
    </div>
  )
}

// Starts analytics. It sits inside the Suspense boundary next to the section, and React only mounts a
// boundary's children together once the section's file has arrived. So PostHog downloads after the first
// section is on screen, not alongside it, which matters on slow mobile networks.
function StartAnalytics() {
  useEffect(() => {
    void initAnalytics()
  }, [])
  return null
}

function App() {
  // The URL decides the section and the open item; the store follows it (see useRouteSync).
  const route = useRouteSync()
  useDocumentTitle(route)
  const activeTab = route.tab
  // The Playground tab goes back to whatever is open there.
  const playgroundTo = usePlaygroundStore(playgroundPath)
  const { t } = useTranslation()

  // The onboarding tour belongs to the Playground screen it points at: leaving it (a tab, Back, Forward) or
  // opening another item there ends the tour as skipped, so it never comes back half way through. Only a route
  // change from the Playground counts, so the Learn button's own jump to the Playground doesn't end the tour
  // it starts. Not done in TourOverlay's unmount, which StrictMode also runs right after the tour opens.
  const previousRoute = useRef(route)
  useEffect(() => {
    const previous = previousRoute.current
    previousRoute.current = route
    const tour = useTourStore.getState()
    if (route.tab !== 'playground') tour.cancelAutoStart()
    if (previous === route || previous.tab !== 'playground') return
    const previousItem = previous.kind === null ? null : previous.slug
    const item = route.kind === null ? null : route.slug
    if (route.tab !== 'playground' || item !== previousItem) tour.end(false)
  }, [route])

  const tabs: { id: TabId; label: string; to: string; dataTour?: string }[] = [
    { id: 'playground', label: t('nav.playground'), to: playgroundTo },
    { id: 'examples', label: t('nav.examples'), to: sectionPath('examples') },
    { id: 'problems', label: t('nav.problems'), to: sectionPath('problems'), dataTour: 'problemsTab' },
    { id: 'learn', label: t('nav.learn'), to: sectionPath('learn') },
  ]

  return (
    // reducedMotion="user" skips Framer Motion animations when the OS asks for reduced motion
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen px-4 sm:px-7">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pt-6 pb-5">
          <div className="flex items-center gap-1.5">
            {/* <div className="flex size-8 items-center justify-center rounded-container bg-accent text-white"> */}
              <LogoMark className="size-6" />
            {/* </div> */}
            {/* The page's one <h1>: the product name, on every tab. Same look as before (Tailwind resets h1 styles). */}
            <h1 className="text-brand text-text">LiveCode</h1>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-3">
            <Tabs tabs={tabs} value={activeTab} label={t('nav.sections')} />
            <div className="flex items-center gap-2">
              <GameLink />
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* One screen per section. The Playground stays at this one place for /, /examples/… and /problems/…,
            so moving between those never remounts it (the editor, line follow and panels keep their state). */}
        <main className="py-6">
          <Suspense fallback={<SectionLoading />}>
            {activeTab === 'playground' && <PlaygroundScreen />}
            {activeTab === 'examples' && <ExamplesScreen />}
            {activeTab === 'problems' && <ProblemsScreen />}
            {activeTab === 'learn' && <LearnScreen />}
            <StartAnalytics />
          </Suspense>
        </main>
      </div>
    </MotionConfig>
  )
}

export default App
