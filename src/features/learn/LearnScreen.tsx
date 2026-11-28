import { useNavigate } from 'react-router'
import Button from '../../components/Button'
import { useTranslation } from '../../i18n/useTranslation'
import { playgroundPath } from '../../lib/routes'
import { usePlaygroundStore } from '../../store/playgroundStore'
import { useTourStore } from '../../store/tourStore'

/** Shows each "printf", "puts", "scanf", "rand" and "srand" in a paragraph in the code font. */
function withCode(text: string) {
  // Splitting on a capture group keeps the matched names at the odd indexes.
  return text.split(/\b(printf|puts|scanf|rand|srand)\b/).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <code key={index} className="font-mono">
        {part}
      </code>
    ),
  )
}

function LearnScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  // Opens the Playground with whatever is open there, and starts the onboarding tour on it. The overlay reads
  // the tour's state when the Playground mounts, so starting it before that screen has loaded is fine.
  function showTour() {
    navigate(playgroundPath(usePlaygroundStore.getState()))
    useTourStore.getState().start('learn')
  }

  return (
    <section className="max-w-170.5 rounded-panel border border-border bg-panel">
      <header className="flex h-11.75 items-center border-b border-border px-4.5">
        <h2 className="text-body-md font-semibold">{t('learn.title')}</h2>
      </header>
      <div className="flex flex-col gap-3 p-4.5 text-body-md text-text">
        <p>{t('learn.p1')}</p>
        <p>{withCode(t('learn.p2'))}</p>
        <p>{withCode(t('learn.p3'))}</p>
        <div>
          <Button variant="secondary" className="min-h-11" onClick={showTour}>
            {t('learn.showTour')}
          </Button>
        </div>
      </div>
    </section>
  )
}

export default LearnScreen
