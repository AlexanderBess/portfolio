<template>
  <section id="home" class="bd-surface" aria-labelledby="hero-title">
    <div class="hero bd-wrap" :lang="locale">
      <div class="meta bd-mono">
        <span class="availability">
          <span class="dot" aria-hidden="true"></span>{{ t('betweenDimensions.hero.availability') }}
        </span>
        <span aria-hidden="true">AB / BETWEEN DIMENSIONS / 01</span>
      </div>

      <div class="stage">
        <div class="copy">
          <p class="kicker bd-mono">{{ t('betweenDimensions.hero.kicker') }}</p>
          <h1 id="hero-title" class="headline">
            <span>{{ t('betweenDimensions.hero.firstLine') }}</span>
            <span>{{ t('betweenDimensions.hero.secondLine') }}</span>
            <span class="accent">{{ t('betweenDimensions.hero.thirdLine') }}</span>
            <span class="accent">{{ t('betweenDimensions.hero.fourthLine') }}</span>
          </h1>
          <p class="description">{{ t('betweenDimensions.hero.description') }}</p>
          <div class="actions">
            <a class="primary" :href="`mailto:${email}`">
              {{ t('betweenDimensions.hero.discuss') }} <span aria-hidden="true">↗</span>
            </a>
            <RouterLink class="work-link" to="#work" aria-current-value="false">
              {{ t('betweenDimensions.hero.work') }} <span aria-hidden="true">↓</span>
            </RouterLink>
          </div>
        </div>

        <HeroVisual :mode="mode" />
      </div>

      <div class="hero-footer">
        <div class="experience">
          <strong>{{ experienceYears }}+</strong>
          <span>
            {{ t('betweenDimensions.hero.experienceLineOne') }}<br />
            {{ t('betweenDimensions.hero.experienceLineTwo') }}
          </span>
        </div>

        <div class="mode-switch">
          <span class="switch-label" aria-hidden="true">{{ t('betweenDimensions.hero.explore') }}</span>
          <div class="modes" role="group" :aria-label="t('betweenDimensions.hero.modeGroup')">
            <button
              v-for="item in coreModes"
              :key="item"
              type="button"
              :aria-pressed="mode === item"
              @click="mode = item"
            >
              <span aria-hidden="true">{{ modeNumbers[item] }} / </span>{{ t(`betweenDimensions.modes.${item}`) }}
            </button>
          </div>
        </div>

        <RouterLink class="scroll-link" to="#work" aria-current-value="false">
          {{ t('betweenDimensions.hero.scroll') }} <span aria-hidden="true">↓</span>
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { portfolioData } from '@/data/portfolioData'
import HeroVisual from './HeroVisual.vue'
import { coreModes, modeNumbers, type CoreMode } from './engineeringCore'

const { t, locale } = useI18n()
const { email, experienceYears } = portfolioData.personalInfo
const mode = ref<CoreMode>('build')
</script>

<style scoped>
.hero {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  min-height: 710px;
  height: calc(100svh - 96px);
  max-height: 1000px;
}

.meta {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 25px;
  color: var(--bd-muted);
  line-height: 11px;
}

.availability { display: flex; align-items: center; gap: 9px; }
.dot { width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--bd-accent); }

.stage {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  min-height: 600px;
}

.copy {
  width: 57%;
  position: relative;
  z-index: 4;
  padding: 25px 0 92px;
  pointer-events: none;
}
.copy > * { pointer-events: auto; }
.kicker { color: var(--bd-muted); margin-bottom: 20px; }

.headline {
  font-size: clamp(56px, 6.75vw, 106px);
  font-weight: 650;
  line-height: .99;
  letter-spacing: -.052em;
  max-width: 900px;
}
.headline span { display: block; }
.hero[lang='ru'] .headline { font-size: clamp(48px, 5.6vw, 89px); }
.accent { color: var(--bd-accent); }

.description {
  font-size: 17px;
  line-height: 1.55;
  color: var(--bd-muted);
  max-width: 435px;
  margin: 26px 0 25px;
  letter-spacing: -.01em;
}

.actions { display: flex; align-items: center; flex-wrap: wrap; gap: 26px; }

.primary {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 25px;
  padding: 15px 19px;
  min-height: 50px;
  background: var(--bd-accent);
  color: var(--bd-primary-text);
  font-size: 14px;
  font-weight: 650;
  transition: transform .2s;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .primary:hover { transform: translateY(-3px); }
}

.work-link { display: inline-flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 500; }
.work-link:hover, .scroll-link:hover { color: var(--bd-accent); }

.hero-footer {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-height: 77px;
  padding: 19px 0 23px;
  border-top: 1px solid var(--bd-line);
  background: var(--bd-bg);
}

.experience { display: flex; align-items: center; gap: 12px; white-space: nowrap; }
.experience strong { font-size: 30px; font-weight: 650; letter-spacing: -.06em; line-height: 1; }
.experience span { color: var(--bd-muted); font: 10px/1.45 var(--bd-mono); text-transform: uppercase; }
.mode-switch { display: flex; align-items: center; gap: 18px; }
.switch-label { color: var(--bd-muted); font: 9px var(--bd-mono); letter-spacing: .08em; }
.modes { display: flex; gap: 16px; }
.modes button {
  padding: 7px 0;
  color: var(--bd-muted);
  font: 10px var(--bd-mono);
  text-transform: uppercase;
  border-bottom: 1px solid transparent;
  white-space: nowrap;
}
.modes button[aria-pressed='true'] { color: var(--bd-accent); border-color: var(--bd-accent); }
.modes button:hover { color: var(--bd-text); }

.scroll-link { color: var(--bd-muted); font: 10px var(--bd-mono); white-space: nowrap; }
.scroll-link span { color: var(--bd-accent); font-size: 17px; margin-left: 6px; }

@media (min-width: 1600px) {
  .headline { font-size: 108px; }
}

@media (max-width: 1100px) {
  .hero { min-height: 680px; }
  .stage { min-height: 550px; }
  .copy { width: 63%; }
  .headline { font-size: clamp(55px, 7.4vw, 88px); }
  .switch-label, .scroll-link { display: none; }
}

@media (min-width: 761px) and (max-width: 900px) {
  .description { max-width: 40vw; }
}

@media (max-width: 760px) {
  .hero { height: auto; min-height: 0; max-height: none; }
  .meta { padding-top: 20px; gap: 6px; font-size: 8px; line-height: 9px; letter-spacing: .035em; }
  .stage { flex-direction: column; align-items: stretch; min-height: 0; }
  .copy { width: 100%; padding: 29px 0 0; }
  .kicker { font-size: 9px; margin-bottom: 14px; }
  .headline { font-size: clamp(45px, 12vw, 77px); letter-spacing: -.062em; line-height: 1.01; }
  .hero[lang='ru'] .headline { font-size: clamp(39px, 10.5vw, 65px); }
  .description { font-size: 14px; max-width: 345px; margin: 18px 0 17px; line-height: 1.5; }
  .actions { gap: 18px; }
  .primary { font-size: 13px; padding: 12px 13px; min-height: 44px; gap: 12px; }
  .work-link { font-size: 13px; }
  .hero-footer { flex-direction: column; align-items: stretch; gap: 15px; padding: 13px 0 17px; min-height: 0; }
  .experience strong { font-size: 25px; }
  .experience span { font-size: 9px; }
  .mode-switch { justify-content: space-between; gap: 10px; }
  .switch-label { display: block; font-size: 8px; }
  .modes { gap: 14px; }
  .modes button { font-size: 9px; min-height: 36px; }
}

@media (max-width: 360px) {
  .mode-switch { flex-wrap: wrap; }
  .modes { gap: 10px; }
}
</style>
