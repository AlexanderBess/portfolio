import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

function signatureLoader(): Plugin {
  return {
    name: 'descent-signature-loader',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { originalUrl, path, server }) {
        if (!server) return
        const url = new URL(originalUrl ?? path, 'http://localhost')
        if (url.pathname !== server.config.base ||
            url.searchParams.getAll('lab').join() !== '1' ||
            url.searchParams.getAll('descent').join() !== '1') return

        const read = (path: string) => readFileSync(resolve(server.config.root, 'src', path), 'utf8')
        const markup = read('preview/signatureLoader.html')
          .replace('<!-- human-core -->', () => read('assets/brand/ab-human-core.svg'))
        return {
          html: html.replace('<script type="module" src="/src/main.ts"></script>', () => `${markup}
            <script data-entry="${server.config.base}src/main.ts">${read('preview/signatureLoader.js')}</script>`),
          tags: [{ tag: 'style', children: read('preview/signatureLoader.css'), injectTo: 'head' }],
        }
      },
    },
  }
}

export default defineConfig({
  plugins: [vue(), signatureLoader()],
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
