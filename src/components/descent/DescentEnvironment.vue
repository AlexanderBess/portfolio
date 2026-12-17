<template>
  <div
    ref="world"
    class="descent-world"
    aria-hidden="true"
    :data-enabled="config.enabled || undefined"
    :data-motion="(config.motion && !hidden) || undefined"
    :data-breathing="config.effects.breathing || undefined"
    :data-matter="config.effects.suspendedMatter || undefined"
    :data-depth="config.effects.depthDescent || undefined"
    :data-parallax="(config.effects.spatialParallax && config.levels.parallax > 0) || undefined"
    :style="levels"
  >
    <div v-for="id in zones" :key="id" class="descent-zone" :data-zone="id" hidden>
      <div v-if="id === 'landscape'" class="descent-terrain"></div>
      <div v-if="id !== 'landscape'" class="descent-air"></div>
      <template v-if="id === 'work' || id === 'capabilities' || id === 'about'">
        <div class="descent-particles"></div>
        <div v-if="id === 'capabilities'" class="descent-forms"><i></i><i></i><i></i></div>
      </template>
      <div v-if="id === 'landscape'" class="descent-forms"><i></i><i></i><i></i></div>
    </div>
  </div>

  <DescentTuner v-if="DescentTuner && tunerEnabled" v-model="config" />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { descentDefaults, levelKeys, readDescentConfig, saveDescentConfig } from './descentConfig'

const zones = ['home', 'work', 'capabilities', 'about', 'engineering-lab', 'contact', 'landscape'] as const
const world = ref<HTMLElement>()
const DescentTuner = import.meta.env.DEV ? defineAsyncComponent(() => import('./DescentTuner.vue')) : null
const route = import.meta.env.DEV ? useRoute() : undefined
const tunerEnabled = computed(() => route?.query.tuner === '1')
const config = ref(structuredClone(descentDefaults))
const emit = defineEmits<{ environment: [enabled: boolean] }>()
const dark = ref(document.documentElement.dataset.theme !== 'light')
const hidden = ref(document.hidden)
const levels = computed(() => Object.fromEntries(
  levelKeys.map(key => [`--descent-${key}`, config.value.levels[key] / 100]),
))

let viewportObserver: IntersectionObserver | undefined
let sizeObserver: ResizeObserver | undefined
let childObserver: MutationObserver | undefined
let themeObserver: MutationObserver | undefined

if (import.meta.env.DEV) {
  watch(tunerEnabled, enabled => {
    config.value = enabled ? readDescentConfig() : structuredClone(descentDefaults)
  }, { immediate: true })
  watch(config, value => {
    if (tunerEnabled.value) saveDescentConfig(value)
  }, { deep: true })
}
watch(() => config.value.enabled && dark.value, active => emit('environment', active), { immediate: true })

function syncVisibility() {
  hidden.value = document.hidden
}

onMounted(() => {
  const layer = world.value
  const host = layer?.parentElement
  if (!layer || !host) return

  const fields = [...layer.querySelectorAll<HTMLElement>('.descent-zone')]
  const anchors = new Map<HTMLElement, HTMLElement>()
  const positionZones = () => {
    const { top, bottom } = host.getBoundingClientRect()
    const bounds = [...anchors].map(([field, anchor]) => [field, anchor.getBoundingClientRect()] as const)
    const labTop = bounds.find(([field]) => field.dataset.zone === 'engineering-lab')?.[1].top
    for (const [field, rect] of bounds) {
      field.style.setProperty('--zone-top', `${rect.top - top}px`)
      const layoutHeight = field.dataset.zone === 'landscape'
        ? bottom - rect.top
        : rect.height
      field.style.setProperty('--zone-height', `${layoutHeight}px`)
      if (field.dataset.zone === 'landscape' && labTop !== undefined) {
        field.style.setProperty('--landscape-lab', `${labTop - rect.top}px`)
      }
      field.hidden = false
    }
  }

  sizeObserver = new ResizeObserver(positionZones)
  viewportObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) target.toggleAttribute('data-visible', isIntersecting)
  })
  for (const field of fields) viewportObserver.observe(field)

  const observeAnchors = () => {
    sizeObserver?.disconnect()
    sizeObserver?.observe(host)
    anchors.clear()
    for (const field of fields) {
      const id = field.dataset.zone === 'landscape' ? 'about' : field.dataset.zone
      const anchor = host.querySelector(`#${id}`)?.closest<HTMLElement>('.bd-surface')
      if (anchor) {
        anchors.set(field, anchor)
        sizeObserver?.observe(anchor)
      } else {
        field.hidden = true
      }
    }
    positionZones()
  }
  childObserver = new MutationObserver(observeAnchors)
  childObserver.observe(host, { childList: true })
  observeAnchors()
  themeObserver = new MutationObserver(() => { dark.value = document.documentElement.dataset.theme !== 'light' })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  document.addEventListener('visibilitychange', syncVisibility)
})

onBeforeUnmount(() => {
  viewportObserver?.disconnect()
  sizeObserver?.disconnect()
  childObserver?.disconnect()
  themeObserver?.disconnect()
  document.removeEventListener('visibilitychange', syncVisibility)
})
</script>

<style src="./descent.css"></style>
