import { createApp, nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Home from './views/Home.vue'
import i18n from './i18n'
import { vReveal } from './directives/reveal'
import '@/assets/main.css'
import '@/styles/main.scss'

const routes = [
  { path: '/', component: Home }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (!to.hash) return

    const target = document.getElementById(to.hash.slice(1))
    if (!target) return

    // Keep native focus navigation from repositioning a section during the smooth scroll.
    target.focus({ preventScroll: true })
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
export const previewReady = import.meta.env.DEV && window.signatureLoader
  ? router.isReady().then(() => nextTick())
  : undefined
