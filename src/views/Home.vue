<template>
  <div class="portfolio" :class="{ 'descent-host': descent }">
    <BetweenDimensionsHero @build-settled="settleCriticalContent" />
    <ProjectsShowcase />
    <CapabilitiesSection />
    <AboutSection />
    <EngineeringLab v-if="labEnabled" :key="String(descent)"
      :spatial-preview="descent" :spatial-active="descent ? descentEnabled : false" :critical-ready="criticalReady"
      @lab-mounted="restoreEntryAnchor" />
    <ContactSection :chapter="labEnabled ? '05' : '04'" />
    <DescentEnvironment v-if="descent" @environment="descentEnabled = $event" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isDescentEnabled } from '../composables/useSectionLink'
import BetweenDimensionsHero from '../components/hero/BetweenDimensionsHero.vue'
import CapabilitiesSection from '../components/editorial/CapabilitiesSection.vue'
import AboutSection from '../components/editorial/AboutSection.vue'
import ProjectsShowcase from '../components/bento/ProjectsShowcase.vue'
import ContactSection from '../components/bento/ContactSection.vue'

const route = useRoute()
const labEnabled = computed(() => import.meta.env.PROD || route.query.lab === '1')
const descent = computed(() => isDescentEnabled(route.query))
const descentEnabled = ref<boolean>()
const criticalReady = ref(false)
const loader = window.signatureLoader
const entryAnchor = descent.value && ['#engineering-lab', '#contact'].includes(route.hash) ? route.hash : ''
const anchorNavigation = entryAnchor ? new AbortController() : undefined
const EngineeringLab = defineAsyncComponent(() => import('../components/engineering-lab/EngineeringLab.vue'))
const DescentEnvironment = defineAsyncComponent(() => import('../components/descent/DescentEnvironment.vue'))

watch(descent, enabled => { if (!enabled) descentEnabled.value = undefined })

function restoreEntryAnchor(section: HTMLElement) {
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
  loader?.portfolioMounted()
})
onBeforeUnmount(() => {
  anchorNavigation?.abort()
})

async function settleCriticalContent() {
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

