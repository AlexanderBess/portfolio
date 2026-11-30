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

      <div class="work-grid">
        <article
          v-for="project in projects"
          :key="project.id"
          class="work-case"
          :class="{
            'work-case--featured': project.id === 'emcd',
            'work-case--open': expanded[project.id],
          }"
          :aria-labelledby="workId(project.id, 'title')"
          @keydown.esc="closeOnEscape($event, project.id)"
        >
          <div class="work-cover">
            <img
              :src="coverUrl(project.id)"
              :alt="project.name"
              :aria-describedby="workId(project.id, 'cover-note')"
              width="1672"
              height="941"
              loading="lazy"
              decoding="async"
            />
          </div>

          <div class="work-summary">
            <div class="work-case-copy">
              <p v-if="project.id === 'emcd'" class="work-type bd-mono">
                {{ t('betweenDimensions.work.emcd.type') }}
              </p>
              <h3 :id="workId(project.id, 'title')">
                {{ project.id === 'emcd' ? t('betweenDimensions.work.emcd.title') : project.name }}
              </h3>
              <p>{{ caseText(project.id, 'summary') }}</p>
              <p v-if="project.id === 'emcd'" class="work-role">
                {{ t('betweenDimensions.work.emcd.role') }}<br />
                {{ project.stack.join(' / ') }}
              </p>
              <p v-else class="work-type bd-mono">{{ caseText(project.id, 'type') }}</p>
            </div>

            <button
              :id="workId(project.id, 'toggle')"
              class="work-toggle"
              type="button"
              :aria-expanded="expanded[project.id]"
              :aria-controls="workId(project.id, 'details')"
              @click="expanded[project.id] = !expanded[project.id]"
            >
              {{ t(project.id === 'emcd' ? 'betweenDimensions.work.emcd.explore' : 'betweenDimensions.work.details') }}
              <span class="sr-only"> — {{ project.name }}</span>
              <span class="work-toggle-icon" aria-hidden="true"></span>
            </button>

            <p :id="workId(project.id, 'cover-note')" class="work-caption">
              {{ t('betweenDimensions.work.coverNote') }}
            </p>
          </div>

          <div
            :id="workId(project.id, 'details')"
            class="work-disclosure"
            :inert="!expanded[project.id]"
          >
            <div class="work-disclosure-clip">
              <div class="work-details">
                <div>
                  <p class="work-accent bd-mono">
                    {{ project.number }} / {{ caseText(project.id, 'detailsLabel') }}
                  </p>
                  <h4>{{ caseText(project.id, 'detailsTitle') }}<span class="work-accent">.</span></h4>
                  <ol class="work-notes" role="list">
                    <li v-for="(note, index) in project.notes" :key="note">
                      <span class="work-accent bd-mono" aria-hidden="true">0{{ index + 1 }}</span>
                      <div>
                        <h5>{{ caseText(project.id, note + '.title') }}</h5>
                        <p>{{ caseText(project.id, note + '.text') }}</p>
                      </div>
                    </li>
                  </ol>

                  <ul v-if="project.stack.length" class="work-stack" role="list">
                    <li v-for="tech in project.stack" :key="tech">{{ tech }}</li>
                  </ul>
                  <a
                    v-if="project.id === 'emcd'"
                    class="work-recommendation"
                    href="/docs/emcd-recommendation.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{ t('betweenDimensions.work.emcd.recommendation') }} <span aria-hidden="true">↗</span>
                  </a>
                  <p v-else class="work-caption work-status">{{ caseText(project.id, 'status') }}</p>
                </div>

                <SystemStudy v-if="project.id === 'emcd'" :expanded="expanded.emcd" />
              </div>
            </div>
          </div>
        </article>
      </div>

      <p class="work-footnote">{{ t('betweenDimensions.work.coverSummary') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import SystemStudy from './SystemStudy.vue'

const { t } = useI18n()

const projects = [
  {
    id: 'emcd',
    name: 'EMCD',
    number: '01',
    stack: ['Vue', 'TypeScript', 'REST', 'WebSocket'],
    notes: ['interfaces', 'architecture', 'realtime'],
  },
  {
    id: 'momento',
    name: 'MOMENTO',
    number: '02',
    stack: ['Nuxt', 'Vue', 'TypeScript'],
    notes: ['services', 'booking'],
  },
  {
    id: 'nexus',
    name: 'NEXUS',
    number: '03',
    stack: [],
    notes: ['direction', 'orchestration'],
  },
] as const

type WorkId = typeof projects[number]['id']

const expanded = reactive<Record<WorkId, boolean>>({ emcd: false, momento: false, nexus: false })

function caseText(id: WorkId, key: string) {
  return t('betweenDimensions.work.' + id + '.' + key)
}

function workId(id: WorkId, part: string) {
  return 'work-' + id + '-' + part
}

function coverUrl(id: WorkId) {
  return import.meta.env.BASE_URL + 'between-dimensions/' + id + '.webp'
}

function closeOnEscape(event: KeyboardEvent, id: WorkId) {
  if (event.defaultPrevented || !expanded[id]) return

  event.preventDefault()
  event.stopPropagation()
  document.getElementById(workId(id, 'toggle'))?.focus()
  expanded[id] = false
}
</script>

<style lang="scss" scoped>
.selected-work {
  --work-reveal: 420ms cubic-bezier(.22, 1, .36, 1);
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

.work-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 30px 24px;
}

.work-cover {
  overflow: hidden;
  aspect-ratio: 1672 / 941;
  background: var(--bd-panel);

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 650ms cubic-bezier(.22, 1, .36, 1), filter 650ms ease;
  }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .work-cover:hover img {
    transform: scale(1.025);
    filter: brightness(1.05);
  }
}

.work-case--featured {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: minmax(0, 1.83fr) minmax(0, 1fr);
  align-items: center;
  column-gap: 35px;

  .work-summary {
    display: block;
    padding-top: 0;
  }

  .work-case-copy h3 {
    margin: 14px 0 16px;
    font-size: clamp(30px, 3.1vw, 49px);
  }

  .work-type { color: var(--bd-text); }

  .work-toggle {
    margin-top: 15px;
    box-shadow: inset 0 -1px currentColor;
  }

  .work-caption { margin-top: 24px; }

  .work-disclosure { grid-column: 1 / -1; }

  .work-details {
    display: grid;
    grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
    align-items: center;
    gap: clamp(26px, 3.5vw, 52px);
    margin-top: 26px;
    padding-top: 33px;

    h4 { font-size: clamp(32px, 3.1vw, 48px); }
  }
}

.work-summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 12px;
  padding-top: 16px;
}

.work-case-copy {
  h3 {
    font-size: clamp(24px, 2vw, 31px);
    font-weight: 650;
    letter-spacing: -.06em;
    line-height: 1.05;
  }

  p { color: var(--bd-muted); }
  h3 + p {
    margin-top: 8px;
    font-size: 14px;
    line-height: 1.65;
  }

  .work-type { margin-top: 9px; }
  .work-type:first-child { margin-top: 0; }
}

.work-role,
.work-stack,
.work-footnote {
  color: var(--bd-muted);
  font: 10px/1.55 var(--bd-mono);
}

.work-role { margin-top: 16px; }

.work-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  min-height: 44px;
  appearance: none;
  background-color: transparent;
  color: var(--bd-accent);
  font-size: 13px;
  -webkit-tap-highlight-color: transparent;
}

.work-toggle-icon {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid currentColor;
  border-radius: 50%;

  &::before,
  &::after {
    position: absolute;
    width: 9px;
    height: 1px;
    background: currentColor;
    content: '';
  }

  &::after {
    transform: rotate(90deg);
    transition: transform var(--work-reveal);
  }
}

.work-case--open .work-toggle-icon {
  &::after { transform: rotate(0); }
}

.work-caption {
  grid-column: 1 / -1;
  margin-top: 9px;
  color: var(--bd-muted);
  font-size: 10px;
  line-height: 1.55;
}

.work-disclosure {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--work-reveal);
}

.work-disclosure-clip {
  min-height: 0;
  overflow: hidden;
}

.work-details {
  margin-top: 22px;
  padding: 24px 0 16px;
  border-top: 1px solid var(--bd-line);
  opacity: 0;
  transform: translateY(-7px);
  transition: opacity var(--work-reveal), transform var(--work-reveal);

  h4 {
    margin: 11px 0 21px;
    font-size: clamp(26px, 2.5vw, 38px);
    font-weight: 600;
    letter-spacing: -.065em;
    line-height: 1.05;
  }
}

.work-case--open {
  .work-disclosure { grid-template-rows: 1fr; }
  .work-details {
    opacity: 1;
    transform: translateY(0);
  }
}

.work-notes {
  display: grid;
  gap: 16px;

  li {
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr);
    gap: 10px;
    font-size: 14px;
  }

  li > span { padding-top: 4px; }
  h5 { font-weight: 600; }
  p {
    margin-top: 5px;
    color: var(--bd-muted);
    line-height: 1.55;
  }
}

.work-stack {
  display: flex;
  flex-wrap: wrap;
  row-gap: 5px;
  margin-top: 23px;

  li {
    display: inline-flex;
    align-items: center;
  }

  li + li::before {
    margin: 0 14px;
    color: var(--bd-accent);
    content: '/';
  }
}

.work-status { margin-top: 17px; }

.work-recommendation {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  margin-top: 11px;
  color: var(--bd-accent);
  font-size: 12px;

  &:hover { text-decoration: underline; }
}

.work-footnote {
  max-width: 740px;
  margin-top: 38px;
}

@media (max-width: 960px) {
  .work-case--featured { column-gap: 24px; }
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

  .work-grid {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 28px;
  }

  .work-case--featured {
    display: block;

    .work-summary { padding-top: 18px; }
    .work-caption { margin-top: 13px; }

    .work-details {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
      margin-top: 20px;
      padding-top: 23px;

      h4 { font-size: 26px; }
    }
  }

  .work-footnote { margin-top: 28px; }
}
</style>
