<template>
  <div class="visual" :class="{ 'can-animate': animate }">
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
    <div class="portrait-crop">
      <picture>
        <source media="(max-width: 480px)" :srcset="`${assets}portrait-main-mobile.webp`" width="768" height="960" />
        <img
          class="portrait"
          :class="{ 'is-visible': visibleMode === 'build' }"
          :src="`${assets}portrait-main.webp`"
          :alt="visibleMode === 'build' ? t('betweenDimensions.hero.portraitAlt') : ''"
          width="1122"
          height="1402"
          fetchpriority="high"
          @load="onBuildSettled(true)"
          @error="onBuildSettled(false)"
        />
      </picture>
      <template v-for="portrait in alternatePortraits" :key="portrait.mode">
        <img
          v-if="requested.has(portrait.mode)"
          class="portrait"
          :class="{ 'is-visible': visibleMode === portrait.mode }"
          :src="assets + portrait.file"
          :alt="visibleMode === portrait.mode ? t(portrait.alt) : ''"
          width="1122"
          height="1402"
          fetchpriority="low"
          decoding="async"
          @load="onPortraitLoad(portrait.mode, $event)"
        />
      </template>
    </div>
    <div class="portrait-frame" aria-hidden="true"></div>
    <span class="figure-index" aria-hidden="true">FIG. 01 / HUMAN</span>
    <span class="figure-label" aria-hidden="true">HUMAN × ENGINEERING — STUDY 001</span>
    <EngineeringGeometry :mode="mode" :animate="animate" />
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EngineeringGeometry from './EngineeringGeometry.vue'
import type { CoreMode } from './engineeringCore'

const props = defineProps<{ mode: CoreMode; animate: boolean }>()
const emit = defineEmits<{ buildSettled: [] }>()
const { t } = useI18n()
const assets = `${import.meta.env.BASE_URL}between-dimensions/`
const alternatePortraits = [
  { mode: 'optimize', file: 'portrait-profile.webp', alt: 'betweenDimensions.hero.profileAlt' },
  { mode: 'automate', file: 'portrait-automate.webp', alt: 'betweenDimensions.hero.automateAlt' },
] as const
const requested = reactive(new Set<CoreMode>())
const ready = new Set<CoreMode>()
const visibleMode = ref<CoreMode>('build')
let buildSettled = false

function onBuildSettled(loaded: boolean) {
  buildSettled = true
  if (loaded) {
    ready.add('build')
    if (props.mode === 'build') visibleMode.value = 'build'
  }
  requested.add('optimize')
  if (props.mode === 'optimize') requested.add('automate')
  emit('buildSettled')
}

async function onPortraitLoad(mode: CoreMode, event: Event) {
  const image = event.currentTarget as HTMLImageElement
  try {
    await image.decode()
  } catch {
    return
  }
  if (!image.isConnected) return

  ready.add(mode)
  if (props.mode === mode) visibleMode.value = mode
}

watch(() => props.mode, mode => {
  if (ready.has(mode)) visibleMode.value = mode
  if (mode !== 'build') requested.add(mode)
  if (mode === 'optimize' && buildSettled) requested.add('automate')
})
</script>

<style scoped>
.visual {
  --frame-top: 9%;
  --frame-left: 9%;
  --frame-right: clamp(12px, 2.5%, 24px);
  --frame-bottom: 5%;
  position: absolute;
  right: -1.1%;
  top: 0;
  bottom: 0;
  z-index: 1;
  isolation: isolate;
  width: 60%;
  overflow: hidden;
}

.portrait-crop {
  position: absolute;
  inset: 0;
  clip-path: inset(0 var(--frame-right) var(--frame-bottom) 0);
}

.portrait-frame {
  position: absolute;
  inset: var(--frame-top) var(--frame-right) var(--frame-bottom) var(--frame-left);
  z-index: 2;
  border-right: 1px solid var(--bd-line);
  border-bottom: 1px solid var(--bd-line);
  pointer-events: none;
}

.portrait-frame::before,
.portrait-frame::after {
  content: '';
  position: absolute;
  width: 9px;
  height: 9px;
  border: solid var(--bd-muted);
  opacity: .55;
}

.portrait-frame::before { top: 0; right: -1px; border-width: 1px 1px 0 0; }
.portrait-frame::after { bottom: -1px; left: 0; border-width: 0 0 1px 1px; }

.guides {
  position: absolute;
  inset: var(--frame-top) var(--frame-right) var(--frame-bottom) var(--frame-left);
  background:
    linear-gradient(90deg, transparent 49.9%, var(--bd-line) 50%, transparent 50.1%),
    linear-gradient(0deg, transparent 49.9%, var(--bd-line) 50%, transparent 50.1%);
  opacity: .5;
}

.solar {
  position: absolute;
  top: -1%;
  left: 3%;
  width: 91%;
  height: 97%;
  object-fit: contain;
  opacity: var(--bd-solar-opacity);
}
.portrait {
  position: absolute;
  right: var(--frame-right);
  bottom: -7%;
  width: calc(100% - var(--frame-right) * 2);
  height: 105%;
  object-fit: contain;
  object-position: right bottom;
  opacity: 0;
  pointer-events: none;
}
.can-animate .portrait { transition: opacity .85s; }
.portrait.is-visible { opacity: 1; }

.figure-index, .figure-label {
  position: absolute;
  top: 9%;
  z-index: 5;
  color: var(--bd-muted);
  font: 10px var(--bd-mono);
}
.figure-index { left: calc(var(--frame-left) + 1%); }
.figure-label { right: 0; font-size: 9px; writing-mode: vertical-rl; letter-spacing: .12em; }

@media (min-width: 1600px) {
  .visual { right: 0; }
}

@media (max-width: 1100px) {
  .visual { width: 62%; }
}

@media (max-width: 760px) {
  .visual {
    --frame-top: 8%;
    --frame-left: 8%;
    --frame-bottom: 4%;
    position: relative;
    right: auto;
    top: auto;
    bottom: auto;
    width: calc(100% + 12px);
    height: clamp(330px, 99vw, 530px);
    margin: 5px 0 0 -6px;
  }

  .portrait { height: 104%; bottom: -6%; }
  .solar { top: 1%; left: 3%; width: 92%; height: 98%; }
  .figure-index, .figure-label { font-size: 8px; }
}
</style>
