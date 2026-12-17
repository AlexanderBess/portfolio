<template>
  <section id="engineering-lab" ref="lab" class="lab bd-surface" :class="{ 'lab-spatial': spatialActive }" aria-labelledby="engineering-lab-heading" tabindex="-1">
    <header class="lab-header">
      <h2 id="engineering-lab-heading" class="bd-mono"><span aria-hidden="true">04 / </span>{{ t('title') }}</h2>
      <div class="lab-label bd-mono">
        <p>{{ t('label') }}</p>
        <a :href="attribution" target="_blank" rel="noopener">{{ t('attribution') }}</a>
      </div>
    </header>
    <div class="lab-viewport" :class="{ 'is-ready': status === 'ready' }" aria-hidden="true">
      <div ref="canvasHost" class="lab-canvas">
        <div v-if="spatialPreview" ref="compositeBounds" class="lab-composite-bounds"></div>
      </div>
      <div class="lab-poster" :class="{ 'is-decoded': posterState === 'decoded', 'is-grounded': groundedPoster }"
        :data-preview-stage="posterStage" aria-hidden="true">
        <picture :key="posterUrl">
          <source v-if="groundedPoster" media="(max-width: 959px)" :srcset="groundedMobilePoster" />
          <img ref="posterImage" :src="posterUrl"
            alt="" loading="lazy" decoding="async" @load="decodePoster" @error="failPoster" />
        </picture>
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
    <p class="sr-only" role="status">{{ fallbackNotice }}</p>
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
      fallbackText: 'The visual preview is unavailable. Stage descriptions and navigation are still available.',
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
      fallbackText: 'Изображение недоступно. Описания и переключение этапов по-прежнему доступны.',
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
const props = withDefaults(defineProps<{
  spatialPreview?: boolean
  spatialActive?: boolean
  criticalReady?: boolean
  startupPreparation?: boolean
}>(), {
  spatialActive: undefined,
})
const emit = defineEmits<{
  labMounted: [section: HTMLElement]
  labSettled: [state: 'ready' | 'fallback']
}>()
const controls = ref<HTMLDivElement | null>(null)
const canvasHost = ref<HTMLDivElement | null>(null)
const compositeBounds = ref<HTMLDivElement>()
const status = ref<'pending' | 'ready' | 'fallback'>('pending')
const playbackReady = ref(false)
const currentStage = ref<StageId>('concept')
const busy = ref(false)
const intent = ref<PlaybackIntent>('awaiting-start')
const reduced = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
const staticNavigation = computed(() => reduced.value || status.value === 'fallback')
const posterStage = computed(() => status.value === 'fallback' ? currentStage.value : 'concept')
const descentPoster = computed(() => props.spatialPreview &&
  (props.spatialActive ?? document.documentElement.dataset.theme !== 'light'))
const groundedPoster = computed(() => descentPoster.value && posterStage.value === 'concept')
const groundedMobilePoster = posters['./assets/posters/descent-concept-mobile.webp']
const posterUrl = computed(() =>
  posters[`./assets/posters/${descentPoster.value ? 'descent-' : ''}${posterStage.value}.webp`])
const posterImage = ref<HTMLImageElement>()
const posterState = ref<'pending' | 'decoded' | 'failed'>('pending')
const fallbackNotice = computed(() => {
  if (status.value !== 'fallback' || posterState.value === 'pending') return ''
  return t(posterState.value === 'decoded' ? 'fallback' : 'fallbackText')
})
let scene: LabSceneController | undefined
let sceneModule: Promise<typeof import('./LabSceneController')> | undefined
let viewportObserver: IntersectionObserver | undefined
let preloadObserver: IntersectionObserver | undefined
let earlyObserver: IntersectionObserver | undefined
let cancelIdle: (() => void) | undefined
let earlyNearby = false
let earlyAllowed = false
let earlyMargin = 0
let inViewport = false
let nearby = false
let loading = false
let initializationFailed = false
let unmounted = false

const connection = props.spatialPreview
  ? (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection
  : undefined

watch(posterUrl, () => { posterState.value = 'pending' }, { flush: 'sync' })

function isCurrentPoster(image: HTMLImageElement) {
  return image === posterImage.value && image.isConnected && image.getAttribute('src') === posterUrl.value
}

async function decodePoster(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  try {
    await image.decode()
  } catch {
    if (isCurrentPoster(image)) posterState.value = 'failed'
    return
  }
  if (isCurrentPoster(image)) posterState.value = 'decoded'
}

function failPoster(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  if (isCurrentPoster(image)) posterState.value = 'failed'
}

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

watch(() => props.spatialActive, active => scene?.setSpatialActive(!!active))
watch(() => props.criticalReady, scheduleVisibility)
watch(() => props.startupPreparation, scheduleVisibility)
watch([status, playbackReady], ([nextStatus, canBegin]) => {
  if (nextStatus === 'fallback') emit('labSettled', 'fallback')
  else if (nextStatus === 'ready' && canBegin) emit('labSettled', 'ready')
}, { flush: 'post' })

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

function canPrepareScene() {
  return !document.hidden && (inViewport || ((nearby || ((earlyNearby || props.startupPreparation) && earlyAllowed)) &&
    (!props.spatialPreview || props.criticalReady)))
}

function scheduleVisibility() {
  if (unmounted) return
  const eligible = (earlyNearby || props.startupPreparation) && props.criticalReady && !nearby && !inViewport && !document.hidden
  if (!eligible) {
    cancelIdle?.()
    cancelIdle = undefined
  } else if (!earlyAllowed && !cancelIdle) {
    const prepare = () => {
      cancelIdle = undefined
      earlyAllowed = true
      void updateVisibility()
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prepare, { timeout: 400 })
      cancelIdle = () => window.cancelIdleCallback(id)
    } else {
      const id = window.setTimeout(prepare, 0)
      cancelIdle = () => window.clearTimeout(id)
    }
  }
  void updateVisibility()
}

function observeApproach() {
  if (!lab.value) return
  const constrained = connection?.saveData || connection?.effectiveType?.includes('2g')
  const ratio = connection?.effectiveType === '3g' ? 1.15 : 1.8
  const margin = constrained ? 600 : Math.max(750, Math.min(2100, Math.round(window.innerHeight * ratio / 100) * 100))
  if (margin === earlyMargin) return

  earlyMargin = margin
  earlyObserver?.disconnect()
  earlyNearby = false
  scheduleVisibility()
  if (margin === 600) return

  earlyObserver = new IntersectionObserver(([entry]) => {
    earlyNearby = entry.isIntersecting
    scheduleVisibility()
  }, { rootMargin: `${margin}px 0px` })
  earlyObserver.observe(lab.value)
}

async function updateVisibility() {
  const active = inViewport && !document.hidden
  const canPrepare = canPrepareScene()
  if (scene) {
    scene.setNearby(canPrepare)
    scene.setActive(active)
    return
  }
  if (!canPrepare || loading || initializationFailed || unmounted) return

  loading = true
  try {
    const { LabSceneController } = await (sceneModule ??= import('./LabSceneController'))
    if (props.spatialPreview && window.signatureLoader) await window.signatureLoader.paint
    if (unmounted || !canPrepareScene() || !canvasHost.value) return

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
    }, compositeBounds.value && { bounds: compositeBounds.value, active: !!props.spatialActive })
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
  if (lab.value) emit('labMounted', lab.value)
  if (!lab.value || !('IntersectionObserver' in window)) {
    status.value = 'fallback'
    return
  }

  viewportObserver = new IntersectionObserver(([entry]) => {
    if (unmounted) return
    inViewport = entry.isIntersecting
    scheduleVisibility()
  })
  preloadObserver = new IntersectionObserver(([entry]) => {
    if (unmounted) return
    nearby = entry.isIntersecting
    scheduleVisibility()
  }, { rootMargin: '600px 0px' })
  viewportObserver.observe(lab.value)
  preloadObserver.observe(lab.value)
  if (props.spatialPreview) {
    observeApproach()
    window.addEventListener('resize', observeApproach)
    connection?.addEventListener('change', observeApproach)
  }
  document.addEventListener('visibilitychange', scheduleVisibility)
})

onBeforeUnmount(() => {
  unmounted = true
  viewportObserver?.disconnect()
  preloadObserver?.disconnect()
  earlyObserver?.disconnect()
  cancelIdle?.()
  window.removeEventListener('resize', observeApproach)
  connection?.removeEventListener('change', observeApproach)
  document.removeEventListener('visibilitychange', scheduleVisibility)
  scene?.dispose()
})
</script>

<style scoped lang="scss">
.lab {
  --lab-graphite: #100f10;
  --lab-ivory: #f0eee7;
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
.lab-composite-bounds { position: absolute; inset: 0; }
.is-ready .lab-canvas { visibility: visible; }

.lab-poster {
  visibility: hidden;

  img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
}

.lab-poster.is-decoded { visibility: visible; }

.is-ready .lab-poster {
  opacity: 0;
  transition: opacity 180ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .is-ready .lab-poster { transition: none; }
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
