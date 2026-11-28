import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// PostHog setup (AC-11 in docs/specs/0002-url-routing-sections-items.md): a page view on every URL change,
// and nothing that could record the student's code.

const posthog = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn() }))
vi.mock('posthog-js', () => ({ default: posthog }))

beforeEach(() => {
  vi.resetModules()
  posthog.init.mockClear()
  posthog.capture.mockClear()
})

afterEach(() => vi.unstubAllEnvs())

async function loadAnalytics() {
  return import('./analytics')
}

describe('initAnalytics', () => {
  it('captures a page view on every URL change (AC-11)', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    vi.stubEnv('VITE_POSTHOG_HOST', 'https://posthog.test')
    const { initAnalytics } = await loadAnalytics()

    await initAnalytics()

    expect(posthog.init).toHaveBeenCalledWith('phc_test', expect.objectContaining({ capture_pageview: 'history_change' }))
  })

  it('keeps everything that could record the student\'s code turned off', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    vi.stubEnv('VITE_POSTHOG_HOST', 'https://posthog.test')
    const { initAnalytics } = await loadAnalytics()

    await initAnalytics()

    expect(posthog.init.mock.calls[0][1]).toMatchObject({
      autocapture: false,
      disable_session_recording: true,
      enable_heatmaps: false,
      mask_all_text: true,
    })
  })

  it('does nothing, and sends nothing, without a key', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '')
    vi.stubEnv('VITE_POSTHOG_HOST', '')
    const { initAnalytics, track } = await loadAnalytics()

    await initAnalytics()
    track('game_link_clicked', {})

    expect(posthog.init).not.toHaveBeenCalled()
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  it('starts PostHog only once', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    vi.stubEnv('VITE_POSTHOG_HOST', 'https://posthog.test')
    const { initAnalytics } = await loadAnalytics()

    // Called twice before the first download finishes, as well as once after.
    await Promise.all([initAnalytics(), initAnalytics()])
    await initAnalytics()

    expect(posthog.init).toHaveBeenCalledTimes(1)
  })

  it('sends events tracked before PostHog finished loading, in order, once it has', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    vi.stubEnv('VITE_POSTHOG_HOST', 'https://posthog.test')
    const { initAnalytics, track } = await loadAnalytics()

    track('theme_changed', { theme: 'dark' })
    track('language_changed', { language: 'uz' })
    expect(posthog.capture).not.toHaveBeenCalled()

    await initAnalytics()
    track('game_link_clicked', {})

    expect(posthog.capture.mock.calls).toEqual([
      ['theme_changed', { theme: 'dark' }],
      ['language_changed', { language: 'uz' }],
      ['game_link_clicked', {}],
    ])
  })
})
