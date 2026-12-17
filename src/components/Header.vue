<template>
  <header class="header-shell bd-surface" :class="{ scrolled, 'descent-preview': descent }">
    <div class="header-frame">
      <div class="header-bar bd-wrap">
        <RouterLink class="brand" :to="sectionLink('#top')" aria-current-value="false" :aria-label="t('betweenDimensions.header.home', { name })">
          <img :src="logo" width="54" height="43" alt="" />
          <span class="wordmark">
            <b>{{ name }}</b>
            <small>{{ t('betweenDimensions.header.role') }}</small>
          </span>
        </RouterLink>

        <nav class="desktop-nav" :aria-label="t('header.a11y.mainNav')">
          <RouterLink v-for="item in navigation" :key="item.hash" :to="sectionLink(item.hash)" aria-current-value="false">
            <small aria-hidden="true">{{ item.number }}</small>{{ t(item.label) }}
          </RouterLink>
        </nav>

        <div class="tools">
          <button
            type="button"
            class="language"
            :aria-label="t('betweenDimensions.header.switchLanguage')"
            @click="toggleLanguage"
          >
            EN / RU
          </button>

          <button
            v-if="showThemeSwitch"
            type="button"
            class="theme-toggle"
            :aria-label="t('betweenDimensions.header.lightTheme')"
            :aria-pressed="isLight"
            :title="t(isLight ? 'header.a11y.darkMode' : 'header.a11y.lightMode')"
            @click="toggleTheme"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2" />
            </svg>
          </button>

          <a
            class="cv-icon"
            :href="cvUrl"
            :download="cvFilename"
            :aria-label="t('cv.downloadAria')"
            :title="t('cv.downloadLabel')"
          >
            <Download :size="16" :stroke-width="1.5" aria-hidden="true" />
          </a>

          <RouterLink class="talk" :to="sectionLink('#contact')" aria-current-value="false">
            {{ t('betweenDimensions.header.contact') }} <span aria-hidden="true">↗</span>
          </RouterLink>

          <button
            ref="menuButton"
            type="button"
            class="menu-toggle"
            :aria-label="t(menuOpen ? 'header.a11y.closeMenu' : 'header.a11y.openMenu')"
            :aria-expanded="menuOpen"
            aria-controls="mobile-menu"
            @click="menuOpen = !menuOpen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <path v-if="menuOpen" d="M5 5l14 14M19 5 5 19" />
              <path v-else d="M3 7h18M3 12h18M3 17h18" />
            </svg>
          </button>
        </div>
      </div>

      <nav
        v-show="menuOpen"
        id="mobile-menu"
        class="mobile-menu"
        :aria-label="t('header.a11y.mainNav')"
      >
        <RouterLink v-for="item in navigation" :key="item.hash" :to="sectionLink(item.hash)" aria-current-value="false" @click="closeMenu()">
          <span aria-hidden="true">{{ item.number }} / </span>{{ t(item.label) }}
        </RouterLink>
        <a :href="cvUrl" :download="cvFilename" @click="closeMenu(true)">
          {{ t('cv.downloadLabel') }}
        </a>
        <RouterLink class="talk" :to="sectionLink('#contact')" aria-current-value="false" @click="closeMenu()">
          {{ t('betweenDimensions.header.contact') }} <span aria-hidden="true">↗</span>
        </RouterLink>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { Download } from 'lucide-vue-next'
import { isDescentEnabled, useSectionLink } from '@/composables/useSectionLink'
import { portfolioData } from '@/data/portfolioData'
import { getCvFilename, getCvUrl } from '@/utils/cv'
import humanCore from '@/assets/brand/ab-human-core.svg'
import graphite from '@/assets/brand/ab-graphite.svg'

const { t, locale } = useI18n()
const route = useRoute()
const descent = computed(() => isDescentEnabled(route.query))
const sectionLink = useSectionLink()
const { name } = portfolioData.personalInfo
const navigation = [
  { number: '01', hash: '#work', label: 'betweenDimensions.header.work' },
  { number: '02', hash: '#capabilities', label: 'betweenDimensions.header.capabilities' },
  { number: '03', hash: '#about', label: 'betweenDimensions.header.about' },
]
const cvUrl = computed(() => getCvUrl(locale.value))
const cvFilename = computed(() => getCvFilename(locale.value))
const showThemeSwitch = import.meta.env.DEV
const isLight = ref(document.documentElement.dataset.theme === 'light')
const logo = computed(() => isLight.value ? graphite : humanCore)

const scrolled = ref(false)
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement>()
const mobile = window.matchMedia('(max-width: 760px)')

function toggleLanguage() {
  const language = locale.value === 'ru' ? 'en' : 'ru'
  locale.value = language
  localStorage.setItem('locale', language)
  document.documentElement.lang = language
}

function toggleTheme() {
  isLight.value = !isLight.value
  const theme = isLight.value ? 'light' : 'dark'
  localStorage.setItem('theme', theme)
  document.documentElement.dataset.theme = theme
  document.documentElement.classList.toggle('dark', !isLight.value)
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute('content', isLight.value ? '#f0eee7' : '#121210')
}

function closeMenu(restoreFocus = false) {
  menuOpen.value = false
  if (restoreFocus) menuButton.value?.focus()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && menuOpen.value) {
    event.preventDefault()
    closeMenu(true)
  }
}

function syncScroll() {
  scrolled.value = window.scrollY > 65
}

function onViewportChange() {
  if (!mobile.matches) closeMenu()
}

onMounted(() => {
  syncScroll()
  window.addEventListener('scroll', syncScroll, { passive: true })
  window.addEventListener('keydown', onKeydown)
  mobile.addEventListener('change', onViewportChange)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', syncScroll)
  window.removeEventListener('keydown', onKeydown)
  mobile.removeEventListener('change', onViewportChange)
})
</script>

<style scoped>
.header-shell {
  position: sticky;
  top: 0;
  z-index: 20;
  height: var(--portfolio-header-height);
  pointer-events: none;
}

.header-frame {
  position: relative;
  padding-top: 22px;
  transition: padding-top .25s;
}

.header-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 30px;
  height: 74px;
  border-bottom: 1px solid var(--bd-line);
  pointer-events: auto;
  transition: height .25s, background-color .25s, box-shadow .25s;
}

.brand {
  display: flex;
  align-items: center;
  justify-self: start;
  gap: 13px;
}

.brand img {
  flex: none;
  width: 54px;
  height: 43px;
  object-fit: contain;
}

.wordmark { display: grid; gap: 4px; }
.wordmark b { font-size: 12px; letter-spacing: .045em; font-weight: 650; text-transform: uppercase; }
.wordmark small { font-size: 10px; color: var(--bd-muted); }

.desktop-nav { display: flex; align-items: center; gap: 28px; }
.desktop-nav a { font-size: 13px; font-weight: 500; white-space: nowrap; }
.desktop-nav small { color: var(--bd-muted); font: 9px var(--bd-mono); margin-right: 5px; }

.tools {
  display: flex;
  align-items: center;
  justify-self: end;
  gap: 20px;
}

.tools button { font: 11px var(--bd-mono); min-height: 44px; }
.language { min-width: 44px; white-space: nowrap; }
.theme-toggle, .cv-icon { display: grid; min-height: 44px; place-items: center; width: 32px; }
.theme-toggle svg { width: 18px; height: 18px; }

.talk {
  border-bottom: 1px solid var(--bd-accent);
  padding: 8px 0;
  color: var(--bd-accent);
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
}

.desktop-nav a:hover, .tools button:hover, .cv-icon:hover { color: var(--bd-accent); }
.menu-toggle, .mobile-menu { display: none; }

.scrolled { background-color: transparent; }
.scrolled .header-frame { padding-top: 12px; }
.scrolled .header-bar {
  background: var(--bd-panel);
  border: 1px solid var(--bd-line);
  box-shadow: 0 8px 24px #00000012;
  height: 60px;
  padding-inline: 20px;
  width: min(100% - 48px, 1100px);
}
.scrolled .wordmark small { display: none; }

/* The bar widens immediately at the top, so clear its floating paint in the same frame. */
.descent-preview:not(.scrolled) { transition-property: color; }
.descent-preview:not(.scrolled) .header-bar { transition-property: height; }

@media (max-width: 1100px) {
  .header-bar { gap: 15px; }
  .desktop-nav { gap: 16px; }
  .tools { gap: 12px; }
  .wordmark small { display: none; }
}

@media (min-width: 761px) and (max-width: 900px) {
  .header-bar, .desktop-nav { gap: 12px; }
  .tools { gap: 10px; }
  .brand { gap: 8px; }
}

@media (max-width: 760px) {
  .header-frame { padding-top: 4px; }
  .header-bar { display: flex; justify-content: space-between; height: 65px; gap: 8px; }
  .brand { gap: 7px; }
  .brand img { width: 44px; height: 36px; }
  .wordmark b { max-width: 82px; font-size: 10px; line-height: 1.25; }
  .desktop-nav, .cv-icon, .tools .talk { display: none; }
  .tools { gap: 9px; }
  .menu-toggle { display: grid; place-items: center; width: 34px; }
  .menu-toggle svg { width: 22px; }

  .scrolled { background-color: var(--bd-bg); }
  .scrolled .header-frame { padding-top: 0; }
  .scrolled .header-bar {
    width: calc(100% - 2 * var(--bd-gutter));
    padding: 0;
    height: 61px;
    background: var(--bd-bg);
    border: 0;
    border-bottom: 1px solid var(--bd-line);
    box-shadow: none;
  }

  .mobile-menu {
    display: grid;
    position: absolute;
    top: 100%;
    width: 100%;
    padding: 8px var(--bd-gutter) 22px;
    background: var(--bd-bg);
    border-bottom: 1px solid var(--bd-line);
    box-shadow: 0 15px 30px #0003;
    max-height: calc(100dvh - 69px);
    overflow-y: auto;
    pointer-events: auto;
  }

  .mobile-menu a {
    padding: 14px 0;
    border-bottom: 1px solid var(--bd-line);
    font-size: 24px;
    letter-spacing: -.04em;
  }

  .mobile-menu .talk { font-size: 16px; }
}
</style>
