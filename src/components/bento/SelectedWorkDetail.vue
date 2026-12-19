<template>
  <article class="project-detail" :style="theme">
    <button
      type="button"
      class="detail-close"
      :aria-label="t('betweenDimensions.work.close')"
      @click="emit('close')"
    >
      <span aria-hidden="true">×</span>
    </button>
    <div>
      <h3
        :id="'work-' + project.id + '-heading'"
        class="detail-brand"
        :class="'detail-brand--' + project.id"
      >
        <template v-if="project.details.logo">
          <span class="sr-only">{{ project.name }}</span>
          <img v-if="showArt" :src="workAsset(project.details.logo)" alt="" width="396" height="109" decoding="async" />
        </template>
        <template v-else>{{ project.name }}</template>
      </h3>
      <p v-if="project.id === 'nexus'" class="detail-status">{{ text('status') }}</p>
      <h4>{{ t('betweenDimensions.work.aboutTitle') }}</h4>
      <p>{{ text('about') }}</p>
      <h4 v-if="project.details.focus" class="focus-title">{{ t('betweenDimensions.work.focusTitle') }}</h4>
      <ul class="detail-tags" role="list">
        <li v-for="tag in project.details.technologies ?? project.details.focus" :key="tag">{{ tag }}</li>
      </ul>
    </div>

    <figure class="detail-figure">
      <div class="blueprint-stage">
        <div class="blueprint-window">
          <img
            v-if="showArt"
            class="blueprint-art"
            :src="workAsset(project.details.blueprint)"
            :alt="text('blueprintAlt')"
            width="1536"
            height="1024"
            decoding="async"
          />
        </div>
        <ul class="blueprint-labels" aria-hidden="true">
          <li v-for="module in project.details.modules" :key="module.key" :style="{ top: module.level + '%' }">
            <span>{{ text('modules.' + module.key) }}</span>
          </li>
        </ul>
      </div>
    </figure>

    <div class="detail-role">
      <h4>{{ text('roleTitle') }}</h4>
      <ul class="detail-contributions" role="list">
        <li v-for="item in contribution" :key="item">{{ item }}</li>
      </ul>
      <div class="detail-outcome">
        <h4>{{ text('resultTitle') }}</h4>
        <p>{{ text('result') }}</p>
        <a
          v-if="project.id === 'emcd'"
          class="detail-recommendation"
          href="/docs/emcd-recommendation.pdf"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ text('recommendation') }} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { workAsset, type Project } from './selectedWork'

const props = defineProps<{ project: Project; showArt: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t, tm, rt } = useI18n()
const key = (field: string) => 'betweenDimensions.work.' + props.project.id + '.' + field
const text = (field: string) => t(key(field))
const contribution = computed(() => (tm(key('role')) as string[]).map(item => rt(item)))
const theme = computed(() => {
  const palette = props.project.details.theme
  return palette && {
    '--detail-border': palette.border,
    '--detail-glow': palette.glow,
    '--detail-surface': palette.surface,
    '--detail-section': palette.section,
    '--detail-rule': palette.rule,
    '--detail-accent': palette.accent,
  }
})
</script>

<style scoped>
.project-detail {
  --detail-border: #635375;
  --detail-glow: #332642;
  --detail-surface: #1a1720;
  --detail-section: #e4d6ef;
  --detail-rule: #594960;
  --detail-accent: #c5a5ee;
  position: relative;
  display: grid;
  flex: 1 0 auto;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.09fr) minmax(0, 1.05fr);
  align-items: start;
  gap: clamp(16px, 2vw, 28px);
  margin-top: 16px;
  padding: 26px 30px;
  border: 1px solid var(--detail-border);
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 97% 105%, var(--detail-glow), transparent 48%),
    linear-gradient(125deg, var(--detail-surface), #18151e 55%, var(--detail-surface));
  color: #e2dce6;
  font: 14px/1.55 var(--bd-sans);
  overflow-wrap: anywhere;
}

.detail-close {
  position: absolute;
  top: 8px;
  right: 8px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 8px;
  color: #f0eaf3;
  font: 25px/1 var(--bd-sans);
  cursor: pointer;
}

.detail-close:focus-visible { outline-offset: -4px; border-radius: 8px; }

.detail-brand {
  margin: 0 0 17px;
  color: var(--detail-section);
}

.detail-brand--emcd {
  width: min(148px, 72%);
  aspect-ratio: 396 / 109;
}

.detail-brand--emcd img { display: block; width: 100%; height: 100%; }
.detail-brand--momento { font: 400 29px/1.1 Georgia, serif; letter-spacing: -.035em; }
.detail-brand--nexus { font: 500 26px/1.1 var(--bd-sans); letter-spacing: .19em; }

.detail-status {
  display: inline-block;
  margin-bottom: 12px;
  padding: 4px 7px;
  border: 1px solid var(--detail-rule);
  border-radius: 5px;
  color: var(--detail-section);
  font: 600 11px/1.35 var(--bd-mono);
  letter-spacing: .07em;
  text-transform: uppercase;
}

h4 {
  margin: 0 0 9px;
  color: var(--detail-section);
  font: 500 13px/1.4 var(--bd-sans);
}

.focus-title { margin-top: 14px; }
.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.detail-tags li {
  padding: 4px 7px;
  border: 1px solid var(--detail-rule);
  border-radius: 6px;
  font: 11px/1.25 var(--bd-mono);
}

.detail-figure {
  justify-self: center;
  align-self: center;
  width: 100%;
  max-width: 365px;
  min-width: 0;
}

.blueprint-stage {
  --label-rail: 115px;
  position: relative;
  padding-left: var(--label-rail);
}

.blueprint-window {
  position: relative;
  overflow: hidden;
  width: 100%;
  aspect-ratio: 1030 / 1024;
}

.blueprint-art {
  position: absolute;
  top: 0;
  left: -24.2718%;
  width: 149.1262%;
  max-width: none;
  height: 100%;
  object-fit: contain;
}

.blueprint-labels {
  position: absolute;
  inset: 0;
}

.blueprint-labels li {
  position: absolute;
  left: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  max-width: var(--label-rail);
  transform: translateY(-50%);
  color: var(--detail-section);
  font: 500 11px/1.2 var(--bd-sans);
}

.blueprint-labels li span { min-width: 0; overflow-wrap: normal; }

.blueprint-labels li::after {
  width: 9px;
  flex: none;
  height: 1px;
  background: var(--detail-accent);
  opacity: .75;
  content: '';
}

.detail-role > h4 { padding-right: 26px; }

.detail-contributions {
  display: grid;
  gap: 5px;
}

.detail-contributions li {
  position: relative;
  padding-left: 15px;
}

.detail-contributions li::before {
  position: absolute;
  top: .75em;
  left: 0;
  width: 7px;
  height: 1px;
  background: var(--detail-accent);
  opacity: .8;
  content: '';
}

.detail-outcome {
  margin-top: 14px;
  padding-top: 13px;
  border-top: 1px solid var(--detail-rule);
}

.detail-recommendation {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  margin-top: 3px;
  color: #f58a53;
  font-size: 12px;
}

.detail-recommendation:hover { text-decoration: underline; }

@media (960px <= width <= 1100px) {
  .project-detail {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 24px;
  }

  .detail-figure { align-self: start; }

  .detail-role {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    column-gap: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--detail-rule);
  }

  .detail-contributions { grid-column: 1; }
  .detail-outcome {
    grid-area: 1 / 2 / span 2;
    margin: 0;
    padding: 0 0 0 18px;
    border-top: 0;
    border-left: 1px solid var(--detail-rule);
  }
}

@media (max-width: 959px) {
  .project-detail {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    margin-top: 13px;
    padding: 23px 19px;
  }

  .detail-role {
    padding-top: 16px;
    border-top: 1px solid var(--detail-rule);
  }
}

@media (max-width: 360px) {
  .project-detail { padding-inline: 15px; }
  .blueprint-stage { --label-rail: 108px; }
  .blueprint-labels li { gap: 3px; }
  .blueprint-labels li::after { width: 7px; }
}
</style>
