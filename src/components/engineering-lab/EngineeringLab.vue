<template>
  <section id="engineering-lab" class="lab bd-surface" aria-labelledby="engineering-lab-heading">
    <div ref="viewport" class="lab-viewport" :class="{ 'is-ready': status === 'ready' }">
      <div v-if="status !== 'ready'" class="lab-poster" aria-hidden="true">
        <div class="lab-stone"></div>
      </div>
      <div ref="canvasHost" class="lab-canvas" aria-hidden="true"></div>
    </div>
    <div class="lab-caption bd-wrap">
      <h2 id="engineering-lab-heading" class="bd-mono">{{ t('title') }}</h2>
      <p>{{ t('description') }}</p>
      <p role="status">{{ status === 'fallback' ? t('fallback') : '' }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LabSceneController } from './LabSceneController'

const { t } = useI18n({
  useScope: 'local',
  messages: {
    en: {
      title: 'Engineering Lab',
      description: 'An ivory marble monolith on dark volcanic sand.',
      fallback: 'Showing a static preview.',
    },
    ru: {
      title: 'Инженерная лаборатория',
      description: 'Светлый мраморный монолит на тёмном вулканическом песке.',
      fallback: 'Показано статичное изображение.',
    },
  },
})

const viewport = ref<HTMLDivElement | null>(null)
const canvasHost = ref<HTMLDivElement | null>(null)
const status = ref<'pending' | 'ready' | 'fallback'>('pending')
let scene: LabSceneController | undefined
let sceneModule: typeof import('./LabSceneController') | undefined
let observer: IntersectionObserver | undefined
let inViewport = false
let loading = false
let initializationFailed = false
let unmounted = false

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

    scene = sceneModule.LabSceneController.create(canvasHost.value, (nextStatus) => {
      status.value = nextStatus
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
}

.lab-viewport {
  position: relative;
  height: clamp(360px, 73svh, 920px);
  overflow: hidden;
  isolation: isolate;
  background: var(--lab-graphite);
  mask-image: linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent);
}

.lab-canvas,
.lab-poster {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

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
  min-height: 8rem;
  padding-block: .75rem 1.25rem;

  h2 { color: var(--bd-accent); }
  p { margin-top: .45rem; }
  [role='status'] { color: var(--bd-muted); }
}

@media (max-width: 760px) {
  .lab-viewport { height: clamp(280px, 65svh, 600px); }
}
</style>
