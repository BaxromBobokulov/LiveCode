import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // React is needed on every page. Its own group (checked first, by priority) keeps it out of the
            // codemirror group below, which would otherwise pull it in as a dependency of the editor's
            // React wrapper and make every page download the editor.
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 2,
            },
            // The code editor (CodeMirror and its parser) is the heaviest dependency. It goes in its own
            // file, which only the Playground and Examples sections load, and which the browser can keep
            // cached across our own releases since it changes far less often than the app code.
            {
              name: 'codemirror',
              test: /node_modules[\\/](@codemirror|@lezer|@uiw|@marijn|codemirror|style-mod|w3c-keyname|crelt)[\\/]/,
              priority: 1,
            },
          ],
        },
      },
    },
  },
})
