<template>
  <div class="portfolio">
    <BetweenDimensionsHero />
    <ProjectsShowcase />
    <CapabilitiesSection />
    <AboutSection />
    <EngineeringLab v-if="EngineeringLab && route.query.lab === '1'" />
    <ContactSection />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import BetweenDimensionsHero from '../components/hero/BetweenDimensionsHero.vue'
import CapabilitiesSection from '../components/editorial/CapabilitiesSection.vue'
import AboutSection from '../components/editorial/AboutSection.vue'
import ProjectsShowcase from '../components/bento/ProjectsShowcase.vue'
import ContactSection from '../components/bento/ContactSection.vue'

const route = useRoute()
const EngineeringLab = import.meta.env.DEV
  ? defineAsyncComponent(() => import('../components/engineering-lab/EngineeringLab.vue'))
  : null
</script>

<style lang="scss" scoped>
.portfolio {
  display: flex;
  flex-direction: column;
}
</style>

