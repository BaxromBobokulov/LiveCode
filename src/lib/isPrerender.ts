/**
 * True only while the build renders each page's HTML in Node (scripts/prerender), where there is no window.
 * CodeMirror only draws itself in the browser, so code is shown as plain text then (StaticCode).
 */
export const isPrerender = typeof window === 'undefined'
