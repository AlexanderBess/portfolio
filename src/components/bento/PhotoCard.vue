<template>
  <div
    ref="cardRef"
    class="photo-card group relative aspect-[3/4] overflow-hidden rounded-2xl lg:col-span-1 lg:aspect-square"
    @mousemove="onMouseMove"
    @mouseleave="onMouseLeave"
  >
    <img
      v-if="loadPhoto"
      :src="portraitUrl"
      :alt="personalInfo.name"
      width="1000"
      height="1200"
      loading="lazy"
      decoding="async"
      class="absolute inset-0 h-full w-full object-cover object-top"
    />

    <div class="photo-card__glare pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { portfolioData } from '@/data/portfolioData'
// Imported so Vite bundles and hashes the asset — raw /src paths only work in dev and 404 in production
import portraitUrl from '@/assets/images/PNG/me.png'

/** Portrait card with cursor-following 3D tilt + glare; tilt is skipped for prefers-reduced-motion. */

const { personalInfo } = portfolioData

const MAX_TILT_DEG = 9

const cardRef = ref<HTMLDivElement | null>(null)
const loadPhoto = ref(false)
let photoObserver: IntersectionObserver | undefined
let rafId = 0

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function onMouseMove(event: MouseEvent): void {
  const card = cardRef.value
  if (!card || reducedMotion) return

  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    const rect = card.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height

    card.style.setProperty('--tilt-x', `${(py - 0.5) * -2 * MAX_TILT_DEG}deg`)
    card.style.setProperty('--tilt-y', `${(px - 0.5) * 2 * MAX_TILT_DEG}deg`)
    card.style.setProperty('--glare-x', `${px * 100}%`)
    card.style.setProperty('--glare-y', `${py * 100}%`)
  })
}

function onMouseLeave(): void {
  const card = cardRef.value
  if (!card) return

  cancelAnimationFrame(rafId)
  card.style.setProperty('--tilt-x', '0deg')
  card.style.setProperty('--tilt-y', '0deg')
}

onMounted(() => {
  if (!cardRef.value || !('IntersectionObserver' in window)) {
    loadPhoto.value = true
    return
  }

  // Native lazy loading can fetch this large, below-the-fold photo during hero startup.
  photoObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    loadPhoto.value = true
    photoObserver?.disconnect()
  }, { rootMargin: '250px 0px' })
  photoObserver.observe(cardRef.value)
})

onBeforeUnmount(() => {
  photoObserver?.disconnect()
  cancelAnimationFrame(rafId)
})
</script>

<style scoped>
.photo-card {
  border: 1px solid var(--card-border);
  transform: perspective(900px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg));
  transition: transform 0.2s ease-out, border-color 0.3s ease;
  will-change: transform;
}

.photo-card:hover {
  border-color: var(--card-border-hover);
}

.photo-card__glare {
  background: radial-gradient(
    circle at var(--glare-x, 50%) var(--glare-y, 50%),
    rgba(255, 255, 255, 0.22),
    transparent 60%
  );
  mix-blend-mode: overlay;
}
</style>
