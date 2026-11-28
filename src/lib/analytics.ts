import type { Locale, Theme } from '../store/settingsStore'

// Privacy-friendly usage analytics via PostHog.
// Only the event names and props below are ever sent: never code, variable values or typed text.
// Without VITE_POSTHOG_KEY / VITE_POSTHOG_HOST (e.g. local dev) every call silently does nothing.

/** Every event LiveCode sends, with its props. */
type AnalyticsEvents = {
  example_opened: { exampleName: string }
  code_run: { source: 'example' | 'custom' }
  // For an unsupported construct: which one (constructName() in src/engine/errors.ts) and the message
  // key that explains it, e.g. "unsupported.pointerArithmetic". Never the code itself.
  code_run_error:
    | { errorType: 'CodeError' }
    | { errorType: 'UnsupportedConstructError'; construct: string; messageKey: string }
  // Run asked for scanf values before running: the Input field was empty, or had some but not enough.
  scanf_input_prompt_shown: { reason: 'empty' | 'notEnough' }
  language_changed: { language: Locale }
  theme_changed: { theme: Theme }
  // The navbar's gamepad link to game.livecode.uz was clicked.
  game_link_clicked: Record<string, never>
  // The Playground tour closed: completed (Got it on the last step) or skipped, the step it ended on (1 to 5),
  // and whether it started by itself on a first visit or from the Learn screen's button.
  tour_ended: { completed: boolean; step: number; trigger: 'auto' | 'learn' }
}

type PostHog = typeof import('posthog-js').default

// PostHog is a big library, so it is downloaded separately (the import() below), after the first section is
// on screen (see StartAnalytics in App.tsx). Events tracked before it arrives wait in `queued`.
let posthog: PostHog | null = null
let isStarting = false
let failedToLoad = false
const queued: { name: string; props: object }[] = []

function isConfigured() {
  return Boolean(import.meta.env.VITE_POSTHOG_KEY && import.meta.env.VITE_POSTHOG_HOST)
}

/**
 * Download and start PostHog once. Page views are captured automatically: one for the page open when it
 * starts, then one on every URL change ('history_change'), so usage can be broken down by section and
 * problem from the path.
 */
export async function initAnalytics() {
  const key = import.meta.env.VITE_POSTHOG_KEY
  const host = import.meta.env.VITE_POSTHOG_HOST
  if (isStarting || !key || !host) return
  isStarting = true

  let loaded: PostHog
  try {
    loaded = (await import('posthog-js')).default
  } catch {
    // Offline, or the file failed to download: analytics stay off for this visit.
    failedToLoad = true
    queued.length = 0
    return
  }

  loaded.init(key, {
    api_host: host,
    capture_pageview: 'history_change',
    // Autocapture, heatmaps and session replay record element text, which would include the user's code.
    autocapture: false,
    capture_dead_clicks: false,
    rageclick: false,
    enable_heatmaps: false,
    disable_session_recording: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
  })
  posthog = loaded
  for (const event of queued.splice(0)) posthog.capture(event.name, event.props)
}

export function track<Name extends keyof AnalyticsEvents>(name: Name, props: AnalyticsEvents[Name]) {
  if (!isConfigured() || failedToLoad) return
  if (posthog) posthog.capture(name, props)
  else queued.push({ name, props })
}
