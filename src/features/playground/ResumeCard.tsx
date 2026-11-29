import { useNavigate } from 'react-router'
import Button from '../../components/Button'
import { getProblem } from '../../data/problems'
import { useTranslation } from '../../i18n/useTranslation'
import { problemPath } from '../../lib/routes'
import { useBadgesStore } from '../../store/badgesStore'
import { usePlaygroundStore } from '../../store/playgroundStore'

/**
 * On the free form Playground, offers to go back to the last opened problem, while it isn't solved yet.
 * The Playground tab always opens / (docs/specs/0002-url-routing-sections-items.md, update 2026-11-29), so
 * this is the one way back to that problem's code without going through the list. Closing it keeps it closed
 * for that problem.
 */
function ResumeCard() {
  const lastProblemId = usePlaygroundStore((state) => state.lastProblemId)
  const dismissedId = usePlaygroundStore((state) => state.resumeDismissedId)
  const dismissResume = usePlaygroundStore((state) => state.dismissResume)
  const passed = useBadgesStore((state) => lastProblemId !== null && state.passedProblems.includes(lastProblemId))
  const navigate = useNavigate()
  const { t, locale } = useTranslation()

  const problem = lastProblemId === null ? undefined : getProblem(lastProblemId)
  if (!problem || passed || dismissedId === problem.id) return null

  return (
    <aside
      aria-label={t('resume.continue')}
      className="flex flex-wrap items-center gap-3 rounded-panel border border-border bg-panel py-2.5 pr-2.5 pl-4.5"
    >
      <p className="min-w-0 flex-1 text-body-md text-text">{t('resume.text', { title: problem.title[locale] })}</p>
      <Button onClick={() => navigate(problemPath(problem.id))}>{t('resume.continue')} →</Button>
      <button
        type="button"
        aria-label={t('resume.close')}
        onClick={dismissResume}
        className="flex size-9 items-center justify-center rounded-control text-textMuted transition-colors hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
        </svg>
      </button>
    </aside>
  )
}

export default ResumeCard
