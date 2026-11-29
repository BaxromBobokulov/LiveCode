import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// The build writes a page per route as dist/<path>/index.html, plus dist/404.html (scripts/prerender). This makes
// `vite preview` serve them the way Vercel does (vercel.json), instead of its own fallback to index.html:
// - /<path>/ redirects to /<path> (trailingSlash: false);
// - /<path> gets dist/<path>/index.html;
// - a path with no file gets dist/404.html with a 404 status.
function previewLikeVercel(): Plugin {
  return {
    name: 'preview-like-vercel',
    configurePreviewServer(server) {
      const outDir = resolve(server.config.root, server.config.build.outDir)
      const isFile = (file: string) => existsSync(file) && statSync(file).isFile()
      server.middlewares.use((request, response, next) => {
        const [pathname, query = ''] = (request.url ?? '/').split('?')
        const search = query ? `?${query}` : ''
        if (pathname === '/' || isFile(join(outDir, pathname))) return next()
        if (pathname.endsWith('/')) {
          response.writeHead(308, { Location: pathname.replace(/\/+$/, '') + search })
          return response.end()
        }
        if (isFile(join(outDir, pathname, 'index.html'))) {
          request.url = `${pathname}/index.html${search}`
          return next()
        }
        const notFound = join(outDir, '404.html')
        if (!isFile(notFound)) return next()
        response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        response.end(readFileSync(notFound))
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), previewLikeVercel()],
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
