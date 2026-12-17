<template>
  <div class="portfolio" :class="{ 'descent-host': descent }">
    <BetweenDimensionsHero @build-settled="settleCriticalContent" />
    <ProjectsShowcase />
    <CapabilitiesSection />
    <AboutSection />
    <EngineeringLab v-if="EngineeringLab && route.query.lab === '1'" :key="String(descent)"
      :spatial-preview="descent" :spatial-active="descent ? descentEnabled : false" :critical-ready="criticalReady"
      :startup-preparation="startupPreparation && descent"
      @lab-settled="loader?.labSettled($event)" @lab-mounted="restorePreviewAnchor" />
    <ContactSection />
    <DescentEnvironment v-if="DescentEnvironment && descent" @environment="descentEnabled = $event" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isDescentPreview } from '../composables/useSectionLink'
import BetweenDimensionsHero from '../components/hero/BetweenDimensionsHero.vue'
import CapabilitiesSection from '../components/editorial/CapabilitiesSection.vue'
import AboutSection from '../components/editorial/AboutSection.vue'
import ProjectsShowcase from '../components/bento/ProjectsShowcase.vue'
import ContactSection from '../components/bento/ContactSection.vue'

const route = useRoute()
const descent = computed(() => isDescentPreview(route.query))
const descentEnabled = ref<boolean>()
const criticalReady = ref(false)
const loader = import.meta.env.DEV && descent.value ? window.signatureLoader : undefined
const startupPreparation = ref(!!loader && !loader.waiting.aborted)
const entryAnchor = descent.value && ['#engineering-lab', '#contact'].includes(route.hash) ? route.hash : ''
const anchorNavigation = entryAnchor ? new AbortController() : undefined
const EngineeringLab = import.meta.env.DEV
  ? defineAsyncComponent(() => import('../components/engineering-lab/EngineeringLab.vue').catch(error => {
    loader?.labSettled('fallback')
    throw error
  }))
  : null
const DescentEnvironment = import.meta.env.DEV
  ? defineAsyncComponent(() => import('../components/descent/DescentEnvironment.vue'))
  : null

watch(descent, enabled => { if (!enabled) descentEnabled.value = undefined })

function stopStartupPreparation() {
  startupPreparation.value = false
}

function restorePreviewAnchor(section: HTMLElement) {
  if (!anchorNavigation || anchorNavigation.signal.aborted || !descent.value || route.hash !== entryAnchor) return
  const target = entryAnchor === '#engineering-lab' ? section : document.getElementById('contact')
  if (!target) return
  target.focus({ preventScroll: true })
  target.scrollIntoView({ behavior: 'instant' })
  // Lab insertion shifts Contact, and font layout can shift either direct target.
  void document.fonts.ready.then(() => requestAnimationFrame(() => {
    if (!anchorNavigation.signal.aborted && route.hash === entryAnchor && document.activeElement === target) {
      target.scrollIntoView({ behavior: 'instant' })
    }
    anchorNavigation.abort()
  }))
}

onMounted(() => {
  if (anchorNavigation) {
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(event, () => anchorNavigation.abort(), { passive: true, signal: anchorNavigation.signal })
    }
  }
  loader?.waiting.addEventListener('abort', stopStartupPreparation, { once: true })
  if (loader?.waiting.aborted) stopStartupPreparation()
  loader?.portfolioMounted()
})
onBeforeUnmount(() => {
  anchorNavigation?.abort()
  loader?.waiting.removeEventListener('abort', stopStartupPreparation)
})

async function settleCriticalContent() {
  if (!import.meta.env.DEV) return
  await document.fonts.ready
  criticalReady.value = true
}
</script>

<style lang="scss" scoped>
.portfolio {
  display: flex;
  flex-direction: column;
}
</style>

