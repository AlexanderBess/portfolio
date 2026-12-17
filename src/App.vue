<template>
  <div id="top" class="portfolio" tabindex="-1">
    <InteractiveGridBg />
    <Header />
    <main>
      <router-view />
    </main>
    <Analytics />
    <SpeedInsights />
  </div>
</template>

<script setup lang="ts">
import { Analytics } from '@vercel/analytics/vue'
import { SpeedInsights } from '@vercel/speed-insights/vue'
import Header from './components/Header.vue'
import InteractiveGridBg from './components/InteractiveGridBg.vue'
</script>

<style scoped>
.portfolio {
  --portfolio-header-height: 96px;
  min-height: 100vh;
}

@media (max-width: 760px) {
  .portfolio { --portfolio-header-height: 69px; }
}
</style>
