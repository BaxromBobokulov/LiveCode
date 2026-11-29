import { dark } from './codeMirrorTheme'

type StaticCodeProps = {
  code: string
  className?: string
}

/**
 * Code as plain text, in the editor's colors, for the HTML the build prepares for each page (scripts/prerender,
 * docs/specs/0004-prerender-routes-for-crawlers.md). CodeMirror only draws itself in the browser, and the code is
 * what crawlers that don't run JavaScript should read. In the browser, React's first render puts CodeMirror here.
 */
function StaticCode({ code, className = '' }: StaticCodeProps) {
  return (
    <pre
      className={`overflow-hidden pr-4 font-mono text-code ${className}`}
      // The editor's own dark colors (codeMirrorTheme.ts), like the CodeMirror theme exception in AGENTS.md.
      style={{ backgroundColor: dark.background, color: dark.text }}
    >
      <code>{code}</code>
    </pre>
  )
}

export default StaticCode
