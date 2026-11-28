// First, so the old "codevision.*" saved values are under their new names before any store reads them.
import './lib/migrateStorage'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'

// Analytics start later, once the first section is on screen (StartAnalytics in App.tsx).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
