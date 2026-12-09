<template>
  <div class="portfolio" :class="{ 'descent-host': descent }">
    <BetweenDimensionsHero @build-settled="settleCriticalContent" />
    <ProjectsShowcase />
    <CapabilitiesSection />
    <AboutSection />
    <EngineeringLab v-if="EngineeringLab && route.query.lab === '1'" :key="String(descent)"
      :spatial-preview="descent" :spatial-active="descent ? descentEnabled : false" :critical-ready="criticalReady" />
    <ContactSection />
    <DescentEnvironment v-if="DescentEnvironment && descent" @environment="descentEnabled = $event" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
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
const EngineeringLab = import.meta.env.DEV
  ? defineAsyncComponent(() => import('../components/engineering-lab/EngineeringLab.vue'))
  : null
const DescentEnvironment = import.meta.env.DEV
  ? defineAsyncComponent(() => import('../components/descent/DescentEnvironment.vue'))
  : null

watch(descent, enabled => { if (!enabled) descentEnabled.value = undefined })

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

