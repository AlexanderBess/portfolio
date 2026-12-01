<template>
  <section id="engineering-lab" ref="lab" class="lab bd-surface" aria-labelledby="engineering-lab-heading">
    <div ref="viewport" class="lab-viewport" :class="{ 'is-ready': status === 'ready' }">
      <div v-if="status !== 'ready'" class="lab-poster" :data-preview-stage="currentStage" aria-hidden="true">
        <div class="lab-stone"></div>
      </div>
      <div ref="canvasHost" class="lab-canvas" aria-hidden="true"></div>
      <div class="lab-insurance" aria-hidden="true"></div>
    </div>
    <div class="lab-caption bd-wrap">
      <header>
        <p class="bd-mono">{{ t('label') }}</p>
        <h2 id="engineering-lab-heading">{{ t('title') }}</h2>
      </header>
      <div class="lab-narrative">
        <p :data-stage="currentStage" aria-live="polite" aria-atomic="true">
          <span>{{ t(`stage.${currentStage}.first`) }}</span>
          <em>{{ t(`stage.${currentStage}.second`) }}</em>
        </p>
        <div class="lab-narrative-cover" aria-hidden="true"></div>
      </div>
      <p role="status">{{ status === 'fallback' ? t('fallback') : '' }}</p>
      <div ref="controls" class="lab-controls">
        <template v-if="staticNavigation">
          <button type="button" :disabled="status === 'pending'" :aria-disabled="busy" @click="stepStage(-1)">
            {{ t('previous') }}
          </button>
          <button type="button" :disabled="status === 'pending'" :aria-disabled="busy" @click="stepStage(1)">
            {{ t('next') }}
          </button>
        </template>
        <button
          v-else
          type="button"
          :class="{ 'lab-begin': intent === 'awaiting-start' }"
          :data-action="intent === 'playing' ? 'pause' : 'play'"
          :disabled="status !== 'ready'"
          @click="setPlaying"
        >
          {{ t(intent === 'awaiting-start' ? 'begin' : intent === 'playing' ? 'pause' : 'resume') }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LabSceneController } from './LabSceneController'
import type { StageId } from './stages'
import { adjacentStage, type PlaybackIntent } from './ExhibitionPlayer'

const { t } = useI18n({
  useScope: 'local',
  messages: {
    en: {
      title: 'The Art of Building',
      label: 'Form from Chaos',
      begin: 'Begin the experience',
      pause: 'Pause',
      resume: 'Resume',
      previous: 'Previous stage',
      next: 'Next stage',
      fallback: 'Showing a simplified static preview.',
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
      begin: 'Начать',
      pause: 'Пауза',
      resume: 'Продолжить',
      previous: 'Предыдущий этап',
      next: 'Следующий этап',
      fallback: 'Показано упрощённое статичное изображение.',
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
const viewport = ref<HTMLDivElement | null>(null)
const canvasHost = ref<HTMLDivElement | null>(null)
const status = ref<'pending' | 'ready' | 'fallback'>('pending')
const currentStage = ref<StageId>('concept')
const busy = ref(false)
const intent = ref<PlaybackIntent>('awaiting-start')
const reduced = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
const staticNavigation = computed(() => reduced.value || status.value === 'fallback')
let scene: LabSceneController | undefined
let sceneModule: typeof import('./LabSceneController') | undefined
let observer: IntersectionObserver | undefined
let inViewport = false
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
  const clip = left === 0 && right === 1 ? 'inset(0)' : `inset(0 ${(1 - right) * 100}% 0 ${left * 100}%)`
  if (element.style.getPropertyValue('--lab-cover') !== clip) {
    element.style.setProperty('--lab-cover', clip)
  }
  element.classList.toggle('has-insurance', insurance)
}

async function updateVisibility() {
  const active = inViewport && !document.hidden
  if (scene) {
    scene.setActive(active)
    return
  }
  if (!active || loading || initializationFailed || unmounted) return

  loading = true
  try {
    sceneModule ??= await import('./LabSceneController')
    if (unmounted || !inViewport || document.hidden || !canvasHost.value) return

    scene = sceneModule.LabSceneController.create(canvasHost.value, {
      playback: (nextIntent, nextReduced) => {
        intent.value = nextIntent
        reduced.value = nextReduced
      },
      status: (nextStatus) => { status.value = nextStatus },
      commit: (stage, acknowledge) => {
        currentStage.value = stage
        void nextTick(acknowledge)
      },
      cover: setCover,
      settled: () => { busy.value = false },
    })
    scene.setActive(true)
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
  if (!viewport.value || !('IntersectionObserver' in window)) {
    status.value = 'fallback'
    return
  }

  observer = new IntersectionObserver(([entry]) => {
    if (unmounted) return
    inViewport = entry.isIntersecting
    void updateVisibility()
  })
  observer.observe(viewport.value)
  document.addEventListener('visibilitychange', updateVisibility)
})

onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  document.removeEventListener('visibilitychange', updateVisibility)
  scene?.dispose()
})
</script>

<style scoped lang="scss">
.lab {
  --lab-graphite: #121210;
  --lab-ivory: #f0eee7;
  --lab-sand: #211d19;
  --lab-cover: inset(0 0 0 100%);
  --lab-basalt: #25231f;
}

.lab-viewport {
  position: relative;
  height: clamp(360px, 73svh, 920px);
  /* Keep very wide windows within the gates' full-frustum coverage. */
  min-height: 25vw;
  overflow: hidden;
  isolation: isolate;
  background: var(--lab-graphite);
  mask-image: linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent);
}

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
  box-shadow: inset 0 2px var(--bd-accent), 16px 17px 24px #0008;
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

.lab-caption {
  padding-block: .75rem 2rem;

  header p { color: var(--bd-accent); }
  h2 { margin-top: .25rem; font-size: clamp(1.1rem, 2vw, 1.6rem); }
  [role='status'] { color: var(--bd-muted); font-size: .85rem; }
}

.lab-narrative {
  position: relative;
  min-block-size: 2.8lh;
  padding-block: .35em;
  font-size: clamp(1.25rem, 2.7vw, 2.1rem);
  line-height: 1.16;

  span, em { display: block; }
  em { font-family: Georgia, serif; }
}

.lab-narrative-cover {
  position: absolute;
  inset: 0;
  background: var(--lab-basalt);
  clip-path: var(--lab-cover);
  pointer-events: none;
}

.lab-controls {
  display: flex;
  flex-wrap: wrap;
  gap: .4rem;
  margin: .65rem 0 0;

  button {
    min-block-size: 44px;
    min-inline-size: 7rem;
    padding: .3rem .65rem;
    border: 1px solid var(--bd-line);
    background: var(--bd-panel);
    color: var(--bd-text);
    font: inherit;
    font-size: .8rem;

    &:disabled { color: var(--bd-muted); }
  }

  .lab-begin {
    background: transparent;
    border-color: var(--bd-accent);
  }
}

@media (max-width: 760px) {
  .lab-viewport { height: clamp(280px, 65svh, 600px); }
}
</style>
