<template>
  <section id="work" class="selected-work bd-surface" tabindex="-1" aria-labelledby="projects-title">
    <div class="bd-wrap">
      <div class="work-index bd-mono">
        <span><span class="work-accent">01 /</span> {{ t('betweenDimensions.work.label') }}</span>
        <span>AB / Between Dimensions</span>
      </div>

      <div class="work-intro">
        <h2 id="projects-title">{{ t('betweenDimensions.work.title') }}<span class="work-accent">.</span></h2>
        <p>{{ t('betweenDimensions.work.intro') }}</p>
      </div>

      <div
        class="work-gallery"
        :class="{ 'work-gallery--open': selected, 'work-gallery--switch': outgoing }"
        @keydown.esc="onEscape"
      >
        <template v-for="(project, index) in projects" :key="project.id">
          <SelectedWorkCard
            :project="project"
            :expanded="selected === project.id"
            :style="{ '--work-column': index + 1 }"
            @click="toggle(project.id)"
          />
          <div
            :id="'work-' + project.id + '-details'"
            class="work-slot"
            :class="{
              'work-slot--active': selected === project.id,
              'work-slot--outgoing': outgoing === project.id,
              'work-slot--closing': !selected && lastSelected === project.id,
            }"
            :inert="selected !== project.id"
            role="region"
            :aria-labelledby="'work-' + project.id + '-heading'"
          >
            <div class="work-slot-clip">
              <SelectedWorkDetail
                :project="project"
                :show-art="selected === project.id || outgoing === project.id || (!selected && lastSelected === project.id)"
                @close="close(true)"
              />
            </div>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SelectedWorkCard from './SelectedWorkCard.vue'
import SelectedWorkDetail from './SelectedWorkDetail.vue'
import { projects, type Project } from './selectedWork'

const { t } = useI18n()
const selected = ref<Project['id'] | null>(null)
const lastSelected = ref<Project['id'] | null>(null)
const outgoing = ref<Project['id'] | null>(null)

function toggle(id: Project['id']) {
  if (selected.value === id) {
    close()
    return
  }

  outgoing.value = selected.value
  selected.value = id
  lastSelected.value = id
}

function close(restoreFocus = false) {
  if (restoreFocus && selected.value) {
    document.getElementById('work-' + selected.value + '-toggle')?.focus({ preventScroll: true })
  }
  selected.value = null
  outgoing.value = null
}

function onEscape(event: KeyboardEvent) {
  if (event.defaultPrevented || !selected.value) return
  event.preventDefault()
  event.stopPropagation()
  close(true)
}
</script>

<style lang="scss" scoped>
.selected-work {
  --work-reveal: cubic-bezier(.22, .75, .25, 1);
  padding: 68px 0 112px;
}

.work-index {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  color: var(--bd-muted);
}

.work-accent { color: var(--bd-accent); }

.work-intro {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  align-items: end;
  gap: 32px;
  margin: 28px 0 40px;

  h2 {
    font-size: clamp(44px, 6.25vw, 96px);
    font-weight: 650;
    line-height: .98;
    letter-spacing: -.075em;
  }

  p {
    max-width: 430px;
    color: var(--bd-muted);
    font-size: 17px;
    line-height: 1.55;
  }
}


.work-gallery {
  display: grid;
  column-gap: clamp(12px, 1.2vw, 16px);
}

.work-slot {
  display: grid;
  min-width: 0;
  grid-template-rows: 0fr;
  transition: grid-template-rows 220ms var(--work-reveal);
}

.work-slot-clip {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  visibility: hidden;
}

.work-slot--active .work-slot-clip,
.work-slot--closing .work-slot-clip {
  visibility: visible;
}

@media (max-width: 959px) and (prefers-reduced-motion: no-preference) {
  .work-slot--active :deep(.project-detail) {
    animation: work-enter 220ms var(--work-reveal) both;
  }

  .work-slot--active :deep(.blueprint-art) {
    animation: work-blueprint 300ms var(--work-reveal) both;
  }
}

@keyframes work-enter {
  from { opacity: 0; }
}

@keyframes work-switch-in {
  from { opacity: .65; }
}

@keyframes work-switch-out {
  from { visibility: visible; opacity: .3; }
  to { visibility: hidden; opacity: 0; }
}

@keyframes work-blueprint {
  from { opacity: 0; transform: translateY(7px) scale(.985); }
}

@media (min-width: 960px) {
  .work-gallery {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: max-content minmax(0, 0fr);
    transition: grid-template-rows 220ms var(--work-reveal);
  }

  .work-gallery--open {
    grid-template-rows: max-content minmax(0, 1fr);
    transition-duration: 480ms;
    transition-timing-function: cubic-bezier(.33, 0, .25, 1);
  }

  .work-gallery > :deep(.project-card) {
    grid-row: 1;
    grid-column: var(--work-column);
  }

  // The inert panels share one track, sized by the tallest detail at the current width.
  .work-slot {
    grid-area: 2 / 1 / auto / -1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    transition: none;
  }

  .work-slot-clip { flex: 1 1 auto; }
}

@media (min-width: 960px) and (prefers-reduced-motion: no-preference) {
  .work-slot--active :deep(.project-detail > *) {
    animation: work-enter 300ms ease-out 80ms both;
  }

  .work-gallery--switch .work-slot--active {
    z-index: 1;
    :deep(.project-detail > :not(.detail-close)) { animation: work-switch-in 190ms ease-out both; }
    :deep(.detail-close) { animation: none; }
  }

  .work-slot--outgoing {
    z-index: 2;
    .work-slot-clip { animation: work-switch-out 120ms ease-out both; }
    :deep(.project-detail) { background: transparent; border-color: transparent; }
    :deep(.detail-close) { visibility: hidden; }
  }
}

@media (max-width: 959px) {
  .work-gallery {
    max-width: 640px;
    margin-inline: auto;
  }

  .work-gallery > :deep(.project-card:not(:first-child)) {
    margin-top: 13px;
  }

  .work-slot { transition-duration: 180ms; }
  .work-slot--active {
    grid-template-rows: 1fr;
    transition-duration: 280ms;
  }
}

@media (max-width: 760px) {
  .selected-work { padding: 48px 0 68px; }
  .work-index { font-size: 9px; }

  .work-intro {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    margin: 24px 0 28px;

    h2 { font-size: clamp(42px, 11vw, 72px); }
    p { font-size: 14px; }
  }
}
</style>
