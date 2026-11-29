// First, so the old "codevision.*" saved values are under their new names before any store reads them.
import './lib/migrateStorage'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { parseRoute } from './lib/routes'
import { preloadSection } from './lib/sections'

// Analytics start later, once the first section is on screen (StartAnalytics in App.tsx).
// The page's HTML was prepared at build time (scripts/prerender). The first section's file is downloaded first,
// so React replaces that HTML with the same section in one go. If the download fails, React starts anyway
// and tries again through the section's lazy() import.
const root = document.getElementById('root')!
preloadSection(parseRoute(window.location.pathname).route.tab)
  .catch(() => {})
  .finally(() => {
    // A fresh render, not hydrateRoot: the prepared HTML is the Uzbek defaults, while this visitor may have a
    // saved language, code or tour state, so React's first render would not match it (see spec 0004).
    createRoot(root).render(
      <StrictMode>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StrictMode>,
    )
  })
