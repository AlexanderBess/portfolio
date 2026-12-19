<template>
  <button
    :id="'work-' + project.id + '-toggle'"
    class="project-card"
    :class="'project-card--' + project.id"
    :style="{
      '--cover-accent': project.accentColor,
      '--cover-ink': project.ink,
      '--cover-border': project.border,
      '--cover-scrim': project.footerScrim,
    }"
    type="button"
    :aria-label="t('betweenDimensions.work.details') + ' — ' + project.name + ', ' + description"
    :aria-expanded="expanded"
    :aria-controls="'work-' + project.id + '-details'"
  >
    <img
      class="cover-art"
      :src="workAsset(project.background)"
      alt=""
      width="1536"
      height="1024"
      loading="lazy"
      decoding="async"
    />
    <span class="cover-copy" aria-hidden="true">
      <span v-if="!project.embeddedWordmark" class="cover-brand">{{ project.name }}</span>
      <span class="cover-description">{{ project.description }}</span>
      <span class="cover-rule"></span>
      <span class="cover-footer">
        <span class="cover-keywords">{{ project.keywords.join(' · ') }}</span>
        <span class="cover-toggle"></span>
      </span>
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { workAsset, type Project } from './selectedWork'

const props = defineProps<{ project: Project; expanded: boolean }>()
const { t } = useI18n()
const description = computed(() => props.project.description.replace(/\n/g, ' '))
</script>

<style scoped>
.project-card {
  position: relative;
  display: block;
  isolation: isolate;
  overflow: hidden;
  container-type: inline-size;
  width: 100%;
  aspect-ratio: 3 / 2;
  padding: 0;
  border: 1px solid var(--cover-border);
  border-radius: 14px;
  background: #1a1720;
  color: var(--cover-ink);
  text-align: left;
  cursor: pointer;
  transition: border-color 200ms ease, box-shadow 200ms ease;
}

.project-card--momento { background: #eee3d9; }
.project-card--nexus { background: #192536; }

.project-card::after {
  position: absolute;
  z-index: -1;
  inset: auto 0 0;
  height: 20%;
  background: var(--cover-scrim, transparent);
  content: '';
}

.project-card[aria-expanded='true'] {
  border-color: var(--cover-accent);
  box-shadow: 0 0 0 1px var(--cover-accent), 0 0 22px color-mix(in srgb, var(--cover-accent) 20%, transparent);
}

.project-card:focus-visible {
  outline: 2px solid var(--bd-accent);
  outline-offset: 3px;
  border-radius: 14px;
}

.cover-art {
  position: absolute;
  z-index: -1;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform-origin: 68% 50%;
  transition: transform 340ms cubic-bezier(.22, .75, .25, 1);
}

.cover-copy {
  position: absolute;
  inset: 0 10%;
  display: block;
}

.cover-brand {
  position: absolute;
  top: 21.8%;
  display: flex;
  align-items: center;
  height: 12%;
  font: 500 clamp(21px, 7.6cqw, 42px)/1 var(--bd-sans);
  letter-spacing: .19em;
}

.project-card--momento .cover-brand {
  font-family: Georgia, serif;
  font-weight: 400;
  letter-spacing: -.045em;
}

.cover-description {
  position: absolute;
  top: 42%;
  left: 0;
  font: 400 clamp(11px, 3cqw, 17px)/1.35 var(--bd-mono);
  letter-spacing: .14em;
  text-transform: uppercase;
  white-space: pre-line;
}

.cover-rule {
  position: absolute;
  top: 67%;
  width: 5.8cqw;
  height: 2px;
  background: var(--cover-accent);
}

.cover-footer {
  position: absolute;
  inset: auto 0 7.2%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cover-keywords {
  font: 400 clamp(11px, 2.15cqw, 13px)/1.3 var(--bd-mono);
  letter-spacing: .03em;
  text-transform: uppercase;
}

.cover-toggle {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 1px solid currentColor;
  border-radius: 50%;
}

.cover-toggle::before,
.cover-toggle::after {
  grid-area: 1 / 1;
  width: 9px;
  height: 1px;
  background: currentColor;
  content: '';
}

.cover-toggle::after {
  transform: rotate(90deg);
}

.project-card[aria-expanded='true'] .cover-toggle::after { transform: rotate(0); }

@media (prefers-reduced-motion: no-preference) {
  .cover-toggle::after { transition: transform 200ms cubic-bezier(.22, .75, .25, 1); }
}

@media (hover: hover) and (pointer: fine) {
  .project-card:hover {
    border-color: var(--cover-accent);
    box-shadow: 0 0 20px color-mix(in srgb, var(--cover-accent) 20%, transparent);
  }
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .project-card[aria-expanded='false']:hover .cover-art { transform: scale(1.025); }
}
</style>
