<template>
  <section id="engineering-lab" ref="lab" class="lab bd-surface" aria-labelledby="engineering-lab-heading">
    <div ref="viewport" class="lab-viewport" :class="{ 'is-ready': status === 'ready' }">
      <div v-if="status !== 'ready'" class="lab-poster" aria-hidden="true">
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
      <fieldset v-if="isDev" class="lab-inspection">
        <legend class="bd-mono">{{ t('inspection') }}</legend>
        <button
          v-for="stage in STAGE_IDS"
          :key="stage"
          type="button"
          :data-stage-request="stage"
          :disabled="status !== 'ready'"
          :aria-disabled="busy || stage === currentStage"
          :aria-pressed="stage === currentStage"
          @click="requestStage(stage)"
        >
          {{ t(`stage.${stage}.name`) }}
        </button>
      </fieldset>
    </div>
  </section>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LabSceneController } from './LabSceneController'
import { STAGE_IDS, type StageId } from './stages'

const { t } = useI18n({
  useScope: 'local',
  messages: {
    en: {
      title: 'The Art of Building',
      label: 'Form from Chaos',
      inspection: 'Dev stage inspection',
      fallback: 'Showing a static preview of the original marble block.',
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
      inspection: 'Проверка этапов · режим разработки',
      fallback: 'Показано статичное изображение исходного мраморного блока.',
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

const isDev = import.meta.env.DEV
const lab = ref<HTMLElement | null>(null)
const viewport = ref<HTMLDivElement | null>(null)
const canvasHost = ref<HTMLDivElement | null>(null)
const status = ref<'pending' | 'ready' | 'fallback'>('pending')
const currentStage = ref<StageId>('concept')
const busy = ref(false)
let scene: LabSceneController | undefined
let sceneModule: typeof import('./LabSceneController') | undefined
let observer: IntersectionObserver | undefined
let inViewport = false
let loading = false
let initializationFailed = false
let unmounted = false

function requestStage(stage: StageId) {
  if (scene?.requestStage(stage)) busy.value = true
}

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
  /* Keep very wide windows within the basalt arc's full-frustum coverage. */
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

.lab-inspection {
  display: flex;
  flex-wrap: wrap;
  gap: .4rem;
  border: 0;
  padding: 0;
  margin: .65rem 0 0;

  legend { margin-bottom: .4rem; color: var(--bd-muted); }

  button {
    min-block-size: 44px;
    padding: .3rem .65rem;
    border: 1px solid var(--bd-line);
    background: var(--bd-panel);
    color: var(--bd-text);
    font: inherit;
    font-size: .8rem;

    &[aria-pressed='true'] { border-color: var(--bd-accent); }
    &:disabled { color: var(--bd-muted); }
  }
}

@media (max-width: 760px) {
  .lab-viewport { height: clamp(280px, 65svh, 600px); }
}
</style>
