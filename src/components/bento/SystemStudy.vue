<template>
  <figure class="system-study" :class="{ 'system-study--expanded': expanded }">
    <div class="study-heading bd-mono" aria-hidden="true">
      <span>{{ t('betweenDimensions.work.study.title') }}</span>
      <span>{{ t('betweenDimensions.work.study.view') }}</span>
    </div>

    <svg class="study-diagram" viewBox="0 0 500 244" role="img" aria-labelledby="emcd-study-title emcd-study-layers">
      <title id="emcd-study-title">{{ t('betweenDimensions.work.study.title') }}</title>
      <desc id="emcd-study-layers">{{ layers.map(label).join(', ') }}</desc>

      <g
        v-for="(layer, index) in layers"
        :key="layer"
        :transform="'translate(0 ' + (58 + index * 44) + ')'"
        :style="{ '--layer-delay': index * 55 + 'ms', '--layer-travel': (1.5 - index) * 40 + 'px' }"
      >
        <path class="study-layer" d="M65 0 180 -26 295 0 180 26Z" />
        <g class="study-annotation" aria-hidden="true">
          <path d="M295 0H328" />
          <text x="335" y="0" dominant-baseline="central">{{ label(layer) }}</text>
        </g>
      </g>
    </svg>

    <figcaption>{{ t('betweenDimensions.work.study.caption') }}</figcaption>
  </figure>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ expanded: boolean }>()

const { t } = useI18n()
const layers = ['interface', 'components', 'state', 'integrations'] as const

function label(layer: typeof layers[number]) {
  return t('betweenDimensions.work.study.' + layer)
}
</script>

<style lang="scss" scoped>
.study-heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px 12px;
  color: var(--bd-muted);
  font-size: 9px;

  span:last-child { color: var(--bd-accent); }
}

.study-diagram {
  display: block;
  width: min(100%, 500px);
  margin: 22px auto 17px;
  overflow: visible;
}

.study-layer {
  fill: var(--bd-accent);
  fill-opacity: .1;
  stroke: var(--bd-accent);
}

g:first-of-type > .study-layer {
  fill: var(--bd-geometry);
  fill-opacity: .26;
  stroke: var(--bd-geometry);
}

.study-annotation {
  path {
    stroke: var(--bd-muted);
    stroke-dasharray: 3 3;
  }

  text {
    fill: var(--bd-text);
    font: 11px var(--bd-sans);
  }
}

figcaption {
  color: var(--bd-muted);
  font-size: 10px;
  line-height: 1.55;
}

@media (prefers-reduced-motion: no-preference) {
  .system-study--expanded {
    .study-layer {
      animation: study-unfold 720ms cubic-bezier(.22, 1, .36, 1) var(--layer-delay) backwards;
    }

    .study-annotation {
      animation: study-label 420ms cubic-bezier(.22, 1, .36, 1) calc(300ms + var(--layer-delay)) backwards;
    }
  }
}

@keyframes study-unfold {
  from { transform: translateY(var(--layer-travel)); }
  to { transform: translateY(0); }
}

@keyframes study-label {
  from {
    opacity: 0;
    transform: translateX(-5px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@media (max-width: 760px) {
  .study-diagram { margin: 14px auto 16px; }
}
</style>
