<template>
  <div class="portfolio">
    <BetweenDimensionsHero />
    <ProjectsShowcase />
    <CapabilitiesSection />
    <AboutSection />
    <ContactSection />
  </div>
</template>

<script setup lang="ts">
import BetweenDimensionsHero from '../components/hero/BetweenDimensionsHero.vue'
import CapabilitiesSection from '../components/editorial/CapabilitiesSection.vue'
import AboutSection from '../components/editorial/AboutSection.vue'
import ProjectsShowcase from '../components/bento/ProjectsShowcase.vue'
import ContactSection from '../components/bento/ContactSection.vue'
</script>

<style lang="scss" scoped>
.portfolio {
  display: flex;
  flex-direction: column;
}
</style>

