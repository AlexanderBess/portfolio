<template>
  <section id="engineering-lab" ref="lab" class="lab bd-surface" aria-labelledby="engineering-lab-heading">
    <header class="lab-header">
      <h2 id="engineering-lab-heading" class="bd-mono"><span aria-hidden="true">04 / </span>{{ t('title') }}</h2>
      <div class="lab-label bd-mono">
        <p>{{ t('label') }}</p>
        <a :href="attribution" target="_blank" rel="noopener">{{ t('attribution') }}</a>
      </div>
    </header>
    <div class="lab-viewport" :class="{ 'is-ready': status === 'ready' }" aria-hidden="true">
      <div ref="canvasHost" class="lab-canvas"></div>
      <div class="lab-poster" :data-preview-stage="posterStage" aria-hidden="true">
        <div class="lab-stone"></div>
        <img :src="posters[`./assets/posters/${posterStage}.webp`]"
          alt="" loading="lazy" decoding="async" />
      </div>
      <div class="lab-insurance"></div>
    </div>
    <div class="lab-narrative">
      <div class="lab-copy">
        <!-- All localized stages share one grid cell so its size does not change at a commit. -->
        <div
          v-for="(stage, index) in STAGE_IDS"
          :key="stage"
          :class="{ 'is-current': stage === currentStage }"
          :aria-hidden="stage !== currentStage"
        >
          <h3 class="bd-mono"><span aria-hidden="true">0{{ index + 1 }} / </span>{{ t(`stage.${stage}.name`) }}</h3>
          <p :data-stage="stage === currentStage ? stage : undefined">
            <span>{{ t(`stage.${stage}.first`) }}</span>
            <em>{{ t(`stage.${stage}.second`) }}</em>
          </p>
        </div>
      </div>
    </div>
    <p class="sr-only" role="status" aria-atomic="true">{{ t(`stage.${currentStage}.name`) }}</p>
    <p class="sr-only" role="status">{{ status === 'fallback' ? t('fallback') : '' }}</p>
    <div ref="controls" class="lab-controls" :class="{ 'is-playback': !staticNavigation && intent !== 'awaiting-start' }">
      <template v-if="staticNavigation">
        <button type="button" :disabled="status !== 'fallback' && !playbackReady" :aria-disabled="busy" @click="stepStage(-1)">
          {{ t('previous') }}
        </button>
        <button type="button" :disabled="status !== 'fallback' && !playbackReady" :aria-disabled="busy" @click="stepStage(1)">
          {{ t('next') }}
        </button>
      </template>
      <button
        v-else
        type="button"
        :class="{ 'lab-begin': intent === 'awaiting-start' }"
        :data-action="intent === 'playing' ? 'pause' : 'play'"
        :disabled="status !== 'ready' || !playbackReady"
        @click="setPlaying"
      >
        {{ t(intent === 'awaiting-start' ? 'begin' : intent === 'playing' ? 'pause' : 'resume') }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import attribution from './assets/attribution.txt?url'
import type { LabSceneController } from './LabSceneController'
import { STAGE_IDS, type StageId } from './stages'
import { adjacentStage, type PlaybackIntent } from './ExhibitionPlayer'

const posters = import.meta.glob<string>('./assets/posters/*.webp', {
  eager: true, query: '?url', import: 'default',
})

const { t } = useI18n({
  useScope: 'local',
  messages: {
    en: {
      title: 'The Art of Building',
      label: 'Form from Chaos',
      attribution: 'Asset credits and licenses',
      begin: 'Begin the experience',
      pause: 'Pause',
      resume: 'Resume',
      previous: 'Previous stage',
      next: 'Next stage',
      fallback: 'Showing a static preview.',
      stage: {
        concept: { name: 'Concept', first: 'Everything begins', second: 'with an idea.' },
        architecture: { name: 'Architecture', first: 'Give the idea', second: 'a structure.' },
        implementation: { name: 'Implementation', first: 'Turn structure', second: 'into reality.' },
        refinement: { name: 'Refinement', first: 'The details make', second: 'the difference.' },
        delivery: { name: 'Delivery', first: 'Built with', second: 'purpose.' },
      },
    },
    ru: {
      title: 'Искусство созидания',
      label: 'Форма из хаоса',
      attribution: 'Источники и лицензии',
      begin: 'Начать',
      pause: 'Пауза',
      resume: 'Продолжить',
      previous: 'Предыдущий этап',
      next: 'Следующий этап',
      fallback: 'Показано статичное изображение.',
      stage: {
        concept: { name: 'Концепция', first: 'Всё начинается', second: 'с идеи.' },
        architecture: { name: 'Архитектура', first: 'Придайте идее', second: 'структуру.' },
        implementation: { name: 'Реализация', first: 'Воплотите структуру', second: 'в реальность.' },
        refinement: { name: 'Доработка', first: 'Всё решают', second: 'детали.' },
        delivery: { name: 'Результат', first: 'Создано', second: 'со смыслом.' },
      },
    },
  },
})

const lab = ref<HTMLElement | null>(null)
const controls = ref<HTMLDivElement | null>(null)
const canvasHost = ref<HTMLDivElement | null>(null)
const status = ref<'pending' | 'ready' | 'fallback'>('pending')
const playbackReady = ref(false)
const currentStage = ref<StageId>('concept')
const busy = ref(false)
const intent = ref<PlaybackIntent>('awaiting-start')
const reduced = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
const staticNavigation = computed(() => reduced.value || status.value === 'fallback')
const posterStage = computed(() => status.value === 'fallback' ? currentStage.value : 'concept')
let scene: LabSceneController | undefined
let sceneModule: Promise<typeof import('./LabSceneController')> | undefined
let viewportObserver: IntersectionObserver | undefined
let preloadObserver: IntersectionObserver | undefined
let inViewport = false
let nearby = false
let loading = false
let initializationFailed = false
let unmounted = false

function setPlaying(event: MouseEvent) {
  scene?.setPlaying((event.currentTarget as HTMLButtonElement).dataset.action === 'play')
}

function stepStage(direction: -1 | 1) {
  if (busy.value) return
  if (status.value === 'fallback') {
    const stage = adjacentStage(currentStage.value, direction)
    scene?.selectFallbackStage(stage)
    currentStage.value = stage
  } else if (scene?.stepStage(direction)) {
    busy.value = true
  }
}

watch(staticNavigation, async () => {
  if (!controls.value?.contains(document.activeElement)) return
  await nextTick()
  controls.value?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
})

function setCover(left: number, right: number, insurance: boolean) {
  const element = lab.value
  if (!element) return
  // The narrative mask and canvas span the same columns, even when the copy is below the scene.
  const mask = left < right
    ? `linear-gradient(to right, #000 ${left * 100}%, transparent ${left * 100}% ${right * 100}%, #000 ${right * 100}%)`
    : ''
  if (element.style.getPropertyValue('--lab-cover') !== mask) {
    element.style.setProperty('--lab-cover', mask)
  }
  element.classList.toggle('has-insurance', insurance)
}

async function updateVisibility() {
  const active = inViewport && !document.hidden
  const canPrepare = (nearby || inViewport) && !document.hidden
  if (scene) {
    scene.setNearby(canPrepare)
    scene.setActive(active)
    return
  }
  if (!canPrepare || loading || initializationFailed || unmounted) return

  loading = true
  try {
    const { LabSceneController } = await (sceneModule ??= import('./LabSceneController'))
    if (unmounted || (!nearby && !inViewport) || document.hidden || !canvasHost.value) return

    scene = LabSceneController.create(canvasHost.value, {
      playback: (nextIntent, nextReduced) => {
        intent.value = nextIntent
        reduced.value = nextReduced
      },
      playbackReady: (ready) => { playbackReady.value = ready },
      status: (nextStatus) => { status.value = nextStatus },
      commit: (stage, acknowledge) => {
        currentStage.value = stage
        void nextTick(acknowledge)
      },
      cover: setCover,
      settled: () => { busy.value = false },
    })
    scene.setNearby(true)
    scene.setActive(inViewport)
  } catch {
    if (!unmounted) {
      initializationFailed = true
      status.value = 'fallback'
    }
  } finally {
    loading = false
  }
}

onMounted(() => {
  if (!lab.value || !('IntersectionObserver' in window)) {
    status.value = 'fallback'
    return
  }

  viewportObserver = new IntersectionObserver(([entry]) => {
    if (unmounted) return
    inViewport = entry.isIntersecting
    void updateVisibility()
  })
  preloadObserver = new IntersectionObserver(([entry]) => {
    if (unmounted) return
    nearby = entry.isIntersecting
    void updateVisibility()
  }, { rootMargin: '600px 0px' })
  viewportObserver.observe(lab.value)
  preloadObserver.observe(lab.value)
  document.addEventListener('visibilitychange', updateVisibility)
})

onBeforeUnmount(() => {
  unmounted = true
  viewportObserver?.disconnect()
  preloadObserver?.disconnect()
  document.removeEventListener('visibilitychange', updateVisibility)
  scene?.dispose()
})
</script>

<style scoped lang="scss">
.lab {
  --lab-graphite: #100f10;
  --lab-ivory: #f0eee7;
  --lab-sand: #211d19;
  --lab-accent: #f58a53;
  --lab-basalt: #25231f;
  --lab-inset: max(var(--bd-gutter), (100% - var(--bd-width)) / 2);
  display: grid;
  grid-template: auto 1fr auto auto / minmax(0, 1fr);
  min-block-size: max(90svh, 25vw, 31rem);
  background: var(--lab-graphite);
  color: var(--lab-ivory);
  isolation: isolate;
  scroll-margin-block-start: 84px;
}

.lab-header {
  grid-area: 1 / 1;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  padding: clamp(1.25rem, 3.5svh, 2.75rem) var(--lab-inset) 0;

  .bd-mono { font-size: .75rem; }
  h2 span { color: var(--lab-accent); }
  p { color: var(--lab-accent); }
}

.lab-label {
  text-align: end;

  a { font-size: .6875rem; text-decoration: underline; }
}

.lab-viewport {
  grid-area: 1 / 1 / -1 / -1;
  position: relative;
  min-inline-size: 0;
  overflow: hidden;
  isolation: isolate;
  background: var(--lab-graphite);
  mask-image: linear-gradient(to bottom, transparent, #000 3%, #000 94%, transparent);
}

.lab-viewport::after {
  position: absolute;
  inset: 0;
  content: '';
  pointer-events: none;
  background: linear-gradient(90deg, #121210b8, transparent 42%);
}

.has-insurance .lab-viewport::after { display: none; }

.lab-canvas,
.lab-poster,
.lab-insurance {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.lab-insurance {
  display: none;
  background: var(--lab-basalt);
}

.has-insurance .lab-insurance { display: block; }

.lab-canvas { visibility: hidden; }
.is-ready .lab-canvas { visibility: visible; }

.lab-poster {
  display: grid;
  place-items: center;
  background: radial-gradient(ellipse at 50% 88%, var(--lab-sand), var(--lab-graphite) 70%);

  img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
}

.is-ready .lab-poster {
  opacity: 0;
  transition: opacity 180ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .is-ready .lab-poster { transition: none; }
}

.lab-stone {
  height: 80%;
  max-width: 72%;
  aspect-ratio: .49;
  border-radius: 2% 2% 1% 1%;
  background:
    linear-gradient(104deg, #b39a83, transparent 7%, transparent 65%, #918477 65%, #aa7861),
    linear-gradient(28deg, #cbbfb2, var(--lab-ivory) 69%, #dbd3c8);
  box-shadow: 16px 17px 24px #0008;
}

.lab-poster[data-preview-stage='architecture'] .lab-stone {
  background:
    linear-gradient(to top, #80756b40 59%, var(--lab-accent) 60% 60.5%, transparent 61%),
    linear-gradient(104deg, #afa092, var(--lab-ivory) 28%, #dbd3c8 68%, #8e7767 69%);
}

.lab-poster:is([data-preview-stage='implementation'], [data-preview-stage='refinement'], [data-preview-stage='delivery']) .lab-stone {
  height: 72%;
  clip-path: polygon(34% 3%, 61% 0, 75% 10%, 79% 26%, 68% 40%, 68% 47%, 93% 62%, 98% 71%,
    73% 81%, 69% 91%, 88% 91%, 88% 100%, 12% 100%, 12% 91%, 31% 91%, 28% 81%, 1% 71%,
    7% 62%, 32% 47%, 32% 40%, 24% 28%, 24% 14%);
}

.lab-poster[data-preview-stage='implementation'] .lab-stone {
  clip-path: polygon(34% 3%, 61% 0, 75% 10%, 79% 26%, 68% 40%, 68% 47%, 95% 54%, 100% 100%,
    0 100%, 0 57%, 32% 47%, 32% 40%, 24% 28%, 24% 14%);
}

.lab-poster[data-preview-stage='delivery'] .lab-stone {
  background: linear-gradient(68deg, #a79585, var(--lab-ivory) 68%, #c3b3a3 92%);
}

.lab-narrative {
  grid-area: 3 / 1;
  z-index: 1;
  padding: 0 var(--lab-inset);
  mask-image: var(--lab-cover, none);
}

.lab-copy {
  display: grid;
  align-items: start;
  inline-size: min(100%, 34vw, 31rem);

  > div { grid-area: 1 / 1; visibility: hidden; }
  > .is-current { visibility: visible; }
  h3 { margin-block-end: .65rem; color: var(--lab-accent); font-size: .75rem; }
  p {
    font-size: clamp(1.65rem, 2.65vw, 3rem);
    font-weight: 550;
    letter-spacing: -.035em;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  span, em { display: block; }
  h3 span { display: inline; }
  em { font-family: Georgia, serif; font-weight: 400; letter-spacing: -.025em; }
}

.lab-controls {
  grid-area: 4 / 1;
  z-index: 1;
  justify-self: start;
  display: flex;
  flex-wrap: wrap;
  gap: .4rem;
  margin: 1.1rem var(--lab-inset) clamp(1.25rem, 4svh, 3rem);

  &.is-playback { justify-self: end; }

  button {
    min-block-size: 44px;
    min-inline-size: 44px;
    padding: .45rem .85rem;
    border: 1px solid #f0eee76b;
    background: #121210e8;
    color: var(--lab-ivory);
    font: .8125rem/1.3 var(--bd-mono);
    cursor: pointer;

    &:enabled:hover { border-color: var(--lab-accent); color: var(--lab-accent); }
    &:focus-visible { outline-color: var(--lab-accent); }
    &:disabled { color: #a8a59d; cursor: default; }
  }

  .lab-begin { border-color: var(--lab-accent); }
  &.is-playback button { min-inline-size: 8.5rem; }
}

@media (max-width: 959px) {
  .lab {
    grid-template-rows: repeat(4, auto);
    min-block-size: 0;
  }

  .lab-header { padding-block-start: 1.25rem; }

  .lab-viewport {
    grid-area: 2 / 1;
    block-size: clamp(20rem, 112vw, 37rem);
    min-block-size: 25vw;
    mask-image: linear-gradient(to bottom, transparent, #000 5%, #000 92%, transparent);

    &::after { display: none; }
  }

  .lab-copy {
    inline-size: min(100%, 37rem);

    p { font-size: clamp(1.55rem, 7.2vw, 2.65rem); }
  }

  .lab-controls { margin-block-end: 1.75rem; }
}

@media (max-width: 959px) and (orientation: landscape) and (max-height: 540px) {
  .lab-viewport { block-size: clamp(18rem, 75svh, 28rem); }
}
</style>
