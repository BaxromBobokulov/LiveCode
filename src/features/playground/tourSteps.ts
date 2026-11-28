import type { TranslationKey } from '../../i18n/translations'

/**
 * The elements the tour lights up. Each is marked in the markup with data-tour="<target>": the editor panel
 * (EditorPanel), the Run button (EditorPanel), the step buttons row and the canvas (ExecutionPanel), and the
 * Problems tab (App, through Tabs).
 */
export type TourTarget = 'editor' | 'run' | 'stepControls' | 'canvas' | 'problemsTab'

/** The tour's five steps, in order (docs/specs/0003-first-visit-onboarding-tour.md). */
export const tourSteps: { target: TourTarget; title: TranslationKey; body: TranslationKey }[] = [
  { target: 'editor', title: 'tour.editor.title', body: 'tour.editor.body' },
  { target: 'run', title: 'tour.run.title', body: 'tour.run.body' },
  { target: 'stepControls', title: 'tour.steps.title', body: 'tour.steps.body' },
  { target: 'canvas', title: 'tour.canvas.title', body: 'tour.canvas.body' },
  { target: 'problemsTab', title: 'tour.problems.title', body: 'tour.problems.body' },
]
