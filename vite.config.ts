import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

function loaderMarkup(entry: string) {
  const read = (path: string) => readFileSync(resolve(__dirname, 'src', path), 'utf8')
  const markup = read('preview/signatureLoader.html')
    .replace('<!-- human-core -->', () => read('assets/brand/ab-human-core.svg'))
  return {
    body: `${markup}\n<script data-entry="${entry}">${read('preview/signatureLoader.js')}</script>`,
    style: read('preview/signatureLoader.css'),
  }
}

function signatureLoader(production: boolean): Plugin {
  return {
    name: production ? 'production-signature-loader' : 'preview-signature-loader',
    apply: production ? 'build' : 'serve',
    transformIndexHtml: {
      order: production ? 'post' : 'pre',
      handler(html, { originalUrl, path, server }) {
        if (production) {
          // Vite has already emitted the hashed entry and its CSS and preload links.
          const entryScript = html.match(/<script type="module"[^>]* src="([^"]+)"><\/script>/)
          if (!entryScript) throw new Error('The Signature Loader requires a built portfolio entry.')
          const [, entry] = entryScript
          const { body, style } = loaderMarkup(entry)
          return {
            html: html.replace(entryScript[0], () => `<link rel="modulepreload" crossorigin href="${entry}">`)
              .replace('</body>', () => `${body}\n</body>`),
            tags: [{ tag: 'style', children: style, injectTo: 'head' }],
          }
        }

        if (!server) return
        const url = new URL(originalUrl ?? path, 'http://localhost')
        if (url.pathname !== server.config.base ||
            url.searchParams.getAll('lab').join() !== '1' ||
            url.searchParams.getAll('descent').join() !== '1') return

        const { body, style } = loaderMarkup(`${server.config.base}src/main.ts`)
        return {
          html: html.replace('<script type="module" src="/src/main.ts"></script>', () => body),
          tags: [{ tag: 'style', children: style, injectTo: 'head' }],
        }
      },
    },
  }
}

export default defineConfig({
  plugins: [vue(), signatureLoader(false), signatureLoader(true)],
  css: {
    preprocessorOptions: {
      scss: {
        // Dart Sass modern API — silences the legacy-js-api deprecation warning
        api: 'modern',
      },
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  server: {
    port: 3000,
    open: true
  }
})
