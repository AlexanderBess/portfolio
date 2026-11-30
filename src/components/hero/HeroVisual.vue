<template>
  <div
    ref="visual"
    class="visual"
    :class="{ 'alternate-solar': mode !== 'build', 'show-profile': showProfile, 'can-animate': canAnimate }"
  >
    <div class="guides" aria-hidden="true"></div>
    <picture>
      <source media="(max-width: 760px)" :srcset="`${assets}solar-projection-mobile.webp`" />
      <img
        class="solar"
        :src="`${assets}solar-projection.webp`"
        alt=""
        width="1122"
        height="1402"
        fetchpriority="low"
        decoding="async"
      />
    </picture>
    <picture>
      <source media="(max-width: 480px)" :srcset="`${assets}portrait-main-mobile.webp`" width="768" height="960" />
      <img
        class="portrait main"
        :src="`${assets}portrait-main.webp`"
        :alt="showProfile ? '' : t('betweenDimensions.hero.portraitAlt')"
        width="1122"
        height="1402"
        fetchpriority="high"
        @load="loadProfile = true"
        @error="loadProfile = true"
      />
    </picture>
    <img
      v-if="loadProfile"
      class="portrait profile"
      :src="profileUrl"
      :alt="showProfile ? t('betweenDimensions.hero.profileAlt') : ''"
      width="1122"
      height="1402"
      fetchpriority="low"
      decoding="async"
      @load="onProfileLoad"
    />
    <img
      v-if="showTrail"
      class="portrait trail"
      :src="profileUrl"
      alt=""
      width="1122"
      height="1402"
      @animationend="showTrail = false"
    />
    <span class="figure-index" aria-hidden="true">FIG. 01 / HUMAN</span>
    <span class="figure-label" aria-hidden="true">HUMAN × ENGINEERING — STUDY 001</span>
    <EngineeringGeometry :mode="mode" :animate="canAnimate" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EngineeringGeometry from './EngineeringGeometry.vue'
import type { CoreMode } from './engineeringCore'

const props = defineProps<{ mode: CoreMode }>()
const { t } = useI18n()
const assets = `${import.meta.env.BASE_URL}between-dimensions/`
const profileUrl = `${assets}portrait-profile.webp`

const visual = ref<HTMLElement>()
const loadProfile = ref(false)
const profileReady = ref(false)
const showProfile = computed(() => props.mode !== 'build' && profileReady.value)
const showTrail = ref(false)

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
const reducedMotion = ref(motionPreference.matches)
const pageVisible = ref(!document.hidden)
const inView = ref(false)
const canAnimate = computed(() => inView.value && pageVisible.value && !reducedMotion.value)
let observer: IntersectionObserver | undefined

async function onProfileLoad(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  try {
    await image.decode()
    profileReady.value = true
  } catch {
    // Keep the main portrait visible if decoding fails.
  }
}

watch([() => props.mode, profileReady, canAnimate], ([mode, ready, animate], [previousMode, wasReady]) => {
  if (mode !== 'automate' || !animate) showTrail.value = false
  else if (ready && (mode !== previousMode || !wasReady)) showTrail.value = true
})

function syncVisibility() {
  pageVisible.value = !document.hidden
}

function syncMotion() {
  reducedMotion.value = motionPreference.matches
}

onMounted(() => {
  if (visual.value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => { inView.value = entry.isIntersecting })
    observer.observe(visual.value)
  }
  document.addEventListener('visibilitychange', syncVisibility)
  motionPreference.addEventListener('change', syncMotion)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  document.removeEventListener('visibilitychange', syncVisibility)
  motionPreference.removeEventListener('change', syncMotion)
})
</script>

<style scoped>
.visual {
  position: absolute;
  right: -1.1%;
  top: 0;
  bottom: 0;
  z-index: 1;
  isolation: isolate;
  width: 60%;
  overflow: hidden;
}

.visual::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  z-index: 2;
  height: 15%;
  background: linear-gradient(transparent, var(--bd-fade));
  pointer-events: none;
}

.guides {
  position: absolute;
  inset: 9% 2% 8% 9%;
  border: 1px solid var(--bd-line);
  background:
    linear-gradient(90deg, transparent 49.9%, var(--bd-line) 50%, transparent 50.1%),
    linear-gradient(0deg, transparent 49.9%, var(--bd-line) 50%, transparent 50.1%);
  opacity: .5;
}

.guides::before,
.guides::after {
  content: '';
  position: absolute;
  width: 13px;
  height: 13px;
  border: solid var(--bd-muted);
}
.guides::before { left: -1px; top: -1px; border-width: 1px 0 0 1px; }
.guides::after { right: -1px; bottom: -1px; border-width: 0 1px 1px 0; }

.solar {
  position: absolute;
  top: -1%;
  left: 3%;
  width: 91%;
  height: 97%;
  object-fit: contain;
  opacity: var(--bd-solar-opacity);
}
.alternate-solar .solar { transform: translateX(34px) rotate(-12deg); opacity: .78; }
.can-animate .solar { transition: transform .65s, opacity .6s; }

.portrait {
  position: absolute;
  right: -2%;
  bottom: -7%;
  width: 99%;
  height: 108%;
  object-fit: contain;
  object-position: right bottom;
  pointer-events: none;
}
.can-animate .portrait { transition: opacity .6s, transform .7s; }
.profile { opacity: 0; transform: translateX(14px); }
.show-profile .main { opacity: 0; transform: translateX(-12px); }
.show-profile .profile { opacity: 1; transform: none; }

.trail {
  z-index: 1;
  filter: blur(3px);
  animation: portrait-trail .8s ease-out both;
}

@keyframes portrait-trail {
  0% { opacity: 0; transform: translateX(20px); }
  35% { opacity: .28; transform: translateX(-40px); }
  100% { opacity: 0; transform: translateX(-86px); }
}

.figure-index, .figure-label {
  position: absolute;
  top: 9%;
  z-index: 5;
  color: var(--bd-muted);
  font: 10px var(--bd-mono);
}
.figure-index { left: 10%; }
.figure-label { right: 0; font-size: 9px; writing-mode: vertical-rl; letter-spacing: .12em; }

@media (min-width: 1600px) {
  .visual { right: 0; }
}

@media (max-width: 1100px) {
  .visual { width: 62%; }
}

@media (max-width: 760px) {
  .visual {
    position: relative;
    right: auto;
    top: auto;
    bottom: auto;
    width: calc(100% + 12px);
    height: clamp(330px, 99vw, 530px);
    margin: 5px 0 0 -6px;
  }

  .portrait { width: 98%; height: 106%; right: -2%; bottom: -6%; }
  .solar { top: 1%; left: 3%; width: 92%; height: 98%; }
  .guides { inset: 8% 3% 7% 8%; }
  .figure-index, .figure-label { font-size: 8px; }
}
</style>
