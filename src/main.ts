import { createApp, nextTick } from 'vue'
import { createRouter, createWebHistory, START_LOCATION } from 'vue-router'
import App from './App.vue'
import Home from './views/Home.vue'
import i18n from './i18n'
import { vReveal } from './directives/reveal'
import '@/assets/main.css'
import '@/styles/main.scss'

const routes = [
  { path: '/', component: Home }
]

const loader = window.signatureLoader
const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (!to.hash) return

    const target = document.getElementById(to.hash.slice(1))
    if (!target) return

    // The initial target cannot receive focus while the loader keeps Home inert.
    if (from === START_LOCATION && loader) {
      void loader.released.then(() => {
        if (router.currentRoute.value === to && target.isConnected && document.activeElement === document.body) {
          target.focus({ preventScroll: true })
        }
      })
    } else {
      target.focus({ preventScroll: true })
    }
    return {
      el: target,
      top: Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    }
  },
})

const app = createApp(App)
app.use(router)
app.use(i18n)
app.directive('reveal', vReveal)
app.mount('#app')

// The Descent bootstrap checks the Home mount after the initial route renders.
export const portfolioReady = loader
  ? router.isReady().then(() => nextTick())
  : undefined
