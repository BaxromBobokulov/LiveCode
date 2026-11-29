import { MotionConfig } from 'framer-motion'
import { Suspense, useEffect, useRef } from 'react'
import GameLink from './components/GameLink'
import LanguageSwitcher from './components/LanguageSwitcher'
import LogoMark from './components/LogoMark'
import Tabs from './components/Tabs'
import ThemeToggle from './components/ThemeToggle'
import { useTranslation } from './i18n/useTranslation'
import { initAnalytics } from './lib/analytics'
import { navTab, sectionPath, type TabId } from './lib/routes'
import { sections } from './lib/sections'
import { useDocumentTitle } from './lib/useDocumentTitle'
import { useRouteSync } from './lib/useRouteSync'
import { useTourStore } from './store/tourStore'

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

const PlaygroundScreen = sections.playground.Component
const ExamplesScreen = sections.examples.Component
const ProblemsScreen = sections.problems.Component
const LearnScreen = sections.learn.Component

function App() {
  // The URL decides the section and the open item; the store follows it (see useRouteSync).
  const route = useRouteSync()
  useDocumentTitle(route)
  // Which screen shows. The tab bar marks the section instead: an open problem is under Problems.
  const activeTab = route.tab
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
    // Always the free form Playground, never the last opened problem.
    { id: 'playground', label: t('nav.playground'), to: '/' },
    { id: 'examples', label: t('nav.examples'), to: sectionPath('examples') },
    { id: 'problems', label: t('nav.problems'), to: sectionPath('problems'), dataTour: 'problemsTab' },
    { id: 'learn', label: t('nav.learn'), to: sectionPath('learn') },
  ]

  return (
    // reducedMotion="user" skips Framer Motion animations when the OS asks for reduced motion
    <MotionConfig reducedMotion="user">
      {/* A column the height of the screen at least, with main taking what the header leaves, so the Playground's
          panels can fill the screen (see PlaygroundScreen) without hardcoding the header's height, which wraps. */}
      <div className="flex min-h-screen flex-col px-4 sm:px-7">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pt-6 pb-5">
          <div className="flex items-center gap-1.5">
            {/* <div className="flex size-8 items-center justify-center rounded-container bg-accent text-white"> */}
              <LogoMark className="size-6" />
            {/* </div> */}
            {/* The page's one <h1>: the product name, on every tab. Same look as before (Tailwind resets h1 styles). */}
            <h1 className="text-brand text-text">LiveCode</h1>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-3">
            <Tabs tabs={tabs} value={navTab(route)} label={t('nav.sections')} />
            <div className="flex items-center gap-2">
              <GameLink />
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* One screen per section. The Playground stays at this one place for /, /examples/… and /problems/…,
            so moving between those never remounts it (the editor, line follow and panels keep their state). */}
        <main className="flex flex-1 flex-col py-6">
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
