<template>
  <div class="geometry" aria-hidden="true">
    <svg viewBox="0 0 220 206">
      <g stroke="currentColor" stroke-opacity=".35" stroke-width=".65" fill="none">
        <circle cx="110" cy="100" r="85" stroke-dasharray="2 5" />
        <path d="M110 6V194M10 100H210" stroke-dasharray="3 4" />
        <path d="M27 28h12m-6-6v12M181 172h12m-6-6v12" />
      </g>
      <g fill="none" stroke="currentColor" stroke-width=".95">
        <path
          v-for="(curve, i) in shape"
          :key="i"
          :d="corePath(curve)"
          :opacity=".42 + i * .055"
        />
      </g>
      <g fill="currentColor" font-size="7" class="axis-labels">
        <text x="116" y="12">Y</text>
        <text x="206" y="95">X</text>
        <text x="8" y="201">CORE / PARAMETRIC OBJECT</text>
      </g>
    </svg>
    <div class="caption"><span>{{ modeNumbers[mode] }} / {{ mode.toUpperCase() }}</span><span>AB.001</span></div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { corePath, coreShape, interpolateCore, modeNumbers, type CoreMode } from './engineeringCore'

const props = defineProps<{ mode: CoreMode; animate: boolean }>()
const morphDuration = 850
const shape = shallowRef(coreShape(props.mode))
let frame: number | undefined

function stopMorph() {
  if (frame !== undefined) cancelAnimationFrame(frame)
  frame = undefined
}

watch([() => props.mode, () => props.animate], ([mode, animate], [previousMode]) => {
  stopMorph()
  const target = coreShape(mode)
  if (!animate || mode === previousMode) {
    shape.value = target
    return
  }

  const from = shape.value
  const start = performance.now()

  function tick(now: number) {
    const progress = Math.min((now - start) / morphDuration, 1)
    if (progress === 1) {
      shape.value = target
      frame = undefined
      return
    }

    const eased = progress * progress * (3 - 2 * progress)
    shape.value = interpolateCore(from, target, eased)
    frame = requestAnimationFrame(tick)
  }

  frame = requestAnimationFrame(tick)
})

onBeforeUnmount(stopMorph)
</script>

<style scoped>
.geometry {
  position: absolute;
  z-index: 3;
  left: 5%;
  bottom: 9%;
  width: 34%;
  max-width: 250px;
  color: var(--bd-geometry);
  pointer-events: none;
}

.geometry svg { display: inline; width: 100%; overflow: visible; }
.axis-labels { font-family: var(--bd-mono); }
.caption {
  display: flex;
  justify-content: space-between;
  color: var(--bd-muted);
  font: 9px var(--bd-mono);
  letter-spacing: .05em;
  margin-top: -2px;
}

@media (max-width: 760px) {
  .geometry { left: 4%; bottom: 10%; width: 33%; }
  .caption { font-size: 7px; }
}
</style>
