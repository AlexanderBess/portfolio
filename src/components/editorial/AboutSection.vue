<template>
  <section id="about" class="about bd-surface" :lang="locale" tabindex="-1" aria-labelledby="about-heading">
    <div class="bd-wrap">
      <p class="section-index bd-mono">
        <span><span class="accent">03 /</span> {{ copy('label') }}</span>
        <span>AB / Between Dimensions</span>
      </p>

      <div class="about-intro">
        <div class="about-copy">
          <p class="about-range bd-mono">{{ copy('range') }} / {{ copy('kicker') }}</p>
          <h2 id="about-heading">{{ copy('title') }}<span class="accent">.</span></h2>
          <p class="about-description">{{ copy('intro') }}</p>
          <RouterLink class="about-contact" to="#contact">{{ copy('contact') }} <span aria-hidden="true">↗</span></RouterLink>
        </div>
        <figure class="about-portrait">
          <img :src="portraitUrl" :alt="t('betweenDimensions.hero.portraitAlt')" width="840" height="1050" loading="lazy" decoding="async" />
          <figcaption class="bd-mono"><span>AB / HUMAN</span><span>{{ copy('portrait') }}</span></figcaption>
        </figure>
      </div>

      <section id="experience" class="journey" tabindex="-1" aria-labelledby="journey-heading">
        <div class="journey-caption bd-mono">
          <h3 id="journey-heading">{{ copy('journey') }}</h3>
          <span>{{ copy('select') }}</span>
        </div>
        <div class="journey-track" role="group" :aria-label="copy('select')">
          <button
            v-for="(chapter, index) in chapters"
            :key="chapter.id"
            class="journey-step"
            type="button"
            :aria-pressed="index === active"
            aria-controls="journey-detail"
            @click="selectChapter(index)"
          >
            <span class="journey-year">{{ chapter.year }}</span>
            <span class="journey-node" aria-hidden="true"></span>
            <span class="journey-company">{{ chapterText(chapter.id, 'name') }}</span>
          </button>
        </div>

        <div class="journey-selection">
          <div id="journey-detail" class="journey-detail" aria-live="polite" aria-atomic="true">
            <div
              v-for="(chapter, index) in chapters"
              :key="chapter.id"
              class="journey-panel"
              :class="{ 'is-current': index === active }"
              :inert="index !== active"
              :aria-hidden="index !== active ? true : undefined"
            >
              <div>
                <p class="chapter-index bd-mono">{{ String(index + 1).padStart(2, '0') }} / {{ copy('chapter') }}</p>
                <p class="chapter-year">{{ chapter.year }}</p>
                <p v-if="chapter.id !== 'contracts'" class="chapter-role bd-mono">{{ chapterText(chapter.id, 'role') }}</p>
              </div>
              <div class="chapter-copy">
                <p class="chapter-company bd-mono">{{ chapterText(chapter.id, 'name') }}</p>
                <h4>{{ chapterText(chapter.id, 'title') }}</h4>
                <div v-if="chapter.id === 'contracts'" class="contract-list">
                  <div v-for="contract in contracts" :key="contract.id">
                    <h5>{{ contract.name }}</h5>
                    <p class="contract-period bd-mono">
                      {{ t('bento.experience.jobs.' + contract.id + '.role') }} · {{ t('bento.experience.jobs.' + contract.id + '.period') }}
                    </p>
                    <p class="chapter-description">{{ chapterText(chapter.id, contract.id) }}</p>
                  </div>
                </div>
                <p v-else class="chapter-description">{{ chapterText(chapter.id, 'description') }}</p>
                <ul class="chapter-tags" role="list">
                  <li v-for="tag in chapter.tags" :key="tag">{{ tag }}</li>
                  <li v-if="chapter.id === 'tenzor'">{{ chapterText(chapter.id, 'enterpriseTag') }}</li>
                  <template v-if="chapter.id === 'independent'">
                    <li>{{ chapterText(chapter.id, 'aiTag') }}</li>
                    <li>{{ chapterText(chapter.id, 'goTag') }}</li>
                  </template>
                </ul>
              </div>
            </div>
          </div>
          <div class="journey-arrows">
            <button type="button" :aria-label="copy('previous')" :aria-disabled="active === 0" @click="selectChapter(active - 1)">←</button>
            <button type="button" :aria-label="copy('next')" :aria-disabled="active === chapters.length - 1" @click="selectChapter(active + 1)">→</button>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()
const portraitUrl = import.meta.env.BASE_URL + 'between-dimensions/portrait-about.webp'

const chapters = [
  { id: 'chrono', year: '2019–21', tags: ['JavaScript', 'PHP', 'NetCat CMS', 'MySQL'] },
  { id: 'crypton', year: '2021–22', tags: ['Vue 3', 'Nuxt', 'TypeScript', 'Ethers.js'] },
  { id: 'tenzor', year: '2022–23', tags: ['React', 'TypeScript'] },
  { id: 'contracts', year: '2023', tags: ['Nuxt', 'SSR', 'React', 'Three.js'] },
  { id: 'emcd', year: '2024–26', tags: ['Vue 3', 'TypeScript', 'WebSockets', 'Storybook'] },
  { id: 'independent', year: '2026', tags: ['MOMENTO'] },
] as const

const contracts = [
  { id: 'anketolog', name: 'Anketolog' },
  { id: 'wsender', name: 'WSender' },
] as const

type ChapterId = typeof chapters[number]['id']
const active = ref(chapters.length - 1)

function selectChapter(index: number) {
  if (index >= 0 && index < chapters.length) active.value = index
}

function copy(key: string) {
  return t('betweenDimensions.about.' + key)
}

function chapterText(id: ChapterId, key: string) {
  return copy('chapters.' + id + '.' + key)
}
</script>

<style scoped lang="scss">
.about { padding: 100px 0 90px; }
.accent { color: var(--bd-accent); }

.section-index,
.journey-caption,
.about-portrait figcaption {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--bd-muted);
}

.section-index { margin-bottom: 32px; }

.about-intro {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, .65fr);
  align-items: center;
  gap: clamp(40px, 8vw, 130px);
}

.about-range { margin-bottom: 24px; color: var(--bd-muted); }

.about-copy h2 {
  max-width: 850px;
  font-size: clamp(50px, 7vw, 105px);
  font-weight: 650;
  line-height: .95;
  letter-spacing: -.065em;
}

.about[lang='ru'] .about-copy h2 { font-size: clamp(42px, 6.1vw, 90px); }

.about-description {
  max-width: 540px;
  margin: 27px 0 20px;
  color: var(--bd-muted);
  font-size: 17px;
  line-height: 1.6;
}

.about-contact {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  border-bottom: 1px solid currentColor;
  color: var(--bd-accent);
  font-size: 13px;
}

.about-portrait {
  width: 100%;
  max-width: 370px;
  justify-self: end;

  img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 4.6;
    object-fit: cover;
    object-position: center 33%;
    background: var(--bd-panel);
  }

  figcaption { margin-top: 10px; font-size: 9px; }
}

.journey { margin-top: 64px; }
.journey-caption { margin-bottom: 22px; }
.journey-caption h3 { font: inherit; }

.journey-track {
  position: relative;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;

  &::before {
    position: absolute;
    top: 42px;
    right: 0;
    left: 0;
    height: 1px;
    background: var(--bd-line);
    content: '';
  }
}

.journey-step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 0 0 14px;
  color: var(--bd-muted);
  text-align: left;
  cursor: pointer;

  &:hover, &[aria-pressed='true'] { color: var(--bd-accent); }
  &[aria-pressed='true'] .journey-node {
    color: var(--bd-accent);
    background: currentColor;
    box-shadow: 0 0 0 5px var(--bd-bg);
  }
}

.journey-year {
  font-size: clamp(19px, 2.3vw, 34px);
  font-weight: 650;
  line-height: 32px;
  letter-spacing: -.06em;
  white-space: nowrap;
}

.journey-node {
  flex: none;
  width: 9px;
  height: 9px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--bd-muted);
  background: var(--bd-bg);
}

.journey-company { font: 11px/1.45 var(--bd-mono); overflow-wrap: anywhere; }

.journey-selection {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 35px;
  margin-top: 35px;
  padding: 24px 0 8px;
}

.journey-detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 190px;
}

.journey-panel {
  // Every chapter contributes its intrinsic height to the same grid area.
  grid-area: 1 / 1;
  display: grid;
  grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
  align-content: start;
  gap: 35px;
  opacity: 0;
  visibility: hidden;
}

.journey-panel.is-current {
  opacity: 1;
  visibility: visible;
}

.chapter-index, .chapter-role { color: var(--bd-muted); }
.chapter-role { margin-top: 12px; line-height: 1.5; }

.chapter-year {
  margin-top: 10px;
  color: var(--bd-accent);
  font-size: clamp(48px, 7.7vw, 112px);
  font-weight: 650;
  line-height: .9;
  letter-spacing: -.075em;
}

.chapter-company { margin-bottom: 12px; color: var(--bd-accent); }

.chapter-copy h4 {
  margin-bottom: 12px;
  font-size: clamp(27px, 3.2vw, 45px);
  font-weight: 650;
  line-height: 1.05;
  letter-spacing: -.05em;
}

.chapter-description { color: var(--bd-muted); font-size: 15px; line-height: 1.6; }

.contract-list {
  display: grid;
  gap: 14px;

  h5 { font-size: 14px; font-weight: 650; }
}

.contract-period { margin: 4px 0; color: var(--bd-muted); line-height: 1.5; }

.chapter-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 17px;
  color: var(--bd-muted);
  font: 10px/1.45 var(--bd-mono);

  li { padding: 5px 8px; border: 1px solid var(--bd-line); }
}

.journey-arrows {
  display: flex;
  gap: 8px;
  align-items: flex-start;

  button {
    flex: none;
    width: 44px;
    height: 44px;
    border: 1px solid var(--bd-line);
    color: var(--bd-accent);
    font-size: 23px;
  }

  button[aria-disabled='true'] { color: var(--bd-muted); opacity: .4; cursor: default; }
  button:not([aria-disabled='true']):hover { border-color: currentColor; }
}

@media (prefers-reduced-motion: no-preference) {
  .journey-panel { transition: opacity 220ms ease, visibility 0s linear 220ms; }
  .journey-panel.is-current { transition-delay: 0s; }
}

@media (min-width: 761px) and (max-width: 960px) {
  .journey-selection { gap: 20px; }
  .journey-panel { gap: 24px; }
  .chapter-year { font-size: clamp(48px, 6.9vw, 76px); }
}

@media (max-width: 760px) {
  .about { padding: 60px 0; }
  .section-index { margin-bottom: 23px; font-size: 9px; }
  .section-index > :last-child { display: none; }
  .about-intro { grid-template-columns: minmax(0, 1fr); gap: 25px; }
  .about-copy h2, .about[lang='ru'] .about-copy h2 { font-size: clamp(40px, 11.3vw, 72px); }
  .about-description { margin: 20px 0; font-size: 15px; }
  .about-portrait { width: 67%; max-width: 280px; }
  .journey { margin-top: 44px; }
  .journey-caption { margin-bottom: 17px; font-size: 9px; }
  .journey-track { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 9px; }
  .journey-track::before, .journey-node { display: none; }
  .journey-step { min-height: 75px; padding: 9px 0 5px; gap: 5px; border-top: 1px solid var(--bd-line); }
  .journey-step[aria-pressed='true'] { border-color: var(--bd-accent); }
  .journey-year { font-size: 25px; line-height: 1.1; }
  .journey-company { font-size: 9px; }
  .journey-selection { position: relative; display: block; margin-top: 20px; }
  .journey-detail { min-height: 0; }
  .journey-panel { grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .chapter-index, .chapter-year { margin-right: 106px; }
  .chapter-year { font-size: clamp(44px, 14vw, 82px); }
  .chapter-copy h4 { font-size: 30px; }
  .journey-arrows { position: absolute; top: 27px; right: 0; }
}
</style>
