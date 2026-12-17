<template>
  <details ref="tuner" class="descent-tuner" @keydown.esc="closeTuner(true)">
    <summary>{{ t('title') }}</summary>
    <div class="descent-controls">
      <p class="descent-light-note">{{ t('lightNote') }}</p>
      <label><input v-model="config.enabled" type="checkbox" /> {{ t('environment') }}</label>
      <label><input v-model="config.motion" type="checkbox" /> {{ t('motion') }}</label>
      <label v-for="key in levelKeys" :key="key" class="descent-slider">
        <span>{{ t(`level.${key}`) }}</span>
        <span aria-hidden="true">{{ config.levels[key] }}</span>
        <input v-model.number="config.levels[key]" type="range" min="0" max="100" />
      </label>
      <fieldset>
        <legend>{{ t('effects') }}</legend>
        <label v-for="key in effectKeys" :key="key">
          <input v-model="config.effects[key]" type="checkbox" /> {{ t(`effect.${key}`) }}
        </label>
      </fieldset>
      <label class="descent-jump">
        {{ t('navigate') }}
        <select @change="jumpToSection">
          <option value="">{{ t('choose') }}</option>
          <option v-for="id in sections" :key="id" :value="id">{{ t(`section.${id}`) }}</option>
        </select>
      </label>
      <div class="descent-actions">
        <button type="button" @click="reset">{{ t('reset') }}</button>
        <button type="button" @click="copyJson">{{ t('copy') }}</button>
        <button type="button" @click="exportJson">{{ t('export') }}</button>
      </div>
      <p v-if="notice" role="status">{{ t(notice) }}</p>
      <textarea v-if="notice === 'manualCopy'" ref="manualJson" :aria-label="t('json')" :value="json" readonly />
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { descentDefaults, effectKeys, levelKeys, type DescentConfig } from './descentConfig'

const { t } = useI18n({
  useScope: 'local',
  messages: {
    en: {
      title: 'The Descent tuner', lightNote: 'The Descent preview uses the dark theme.',
      environment: 'Environment', motion: 'Environmental motion', effects: 'Effects',
      level: { solar: 'Solar intensity', depth: 'Spatial depth', atmosphere: 'Atmosphere', parallax: 'Parallax', particles: 'Particles' },
      effect: { breathing: 'Solar breathing', suspendedMatter: 'Suspended matter', depthDescent: 'Depth descent', spatialParallax: 'Spatial parallax' },
      navigate: 'Jump to section', choose: 'Choose a section', reset: 'Reset defaults', copy: 'Copy JSON', export: 'Export JSON',
      copied: 'Configuration copied.', manualCopy: 'Select and copy the configuration below.', json: 'Configuration JSON',
      section: { home: 'Hero', work: 'Selected Work', capabilities: 'Capabilities', about: 'About', experience: 'Experience',
        'engineering-lab': 'Engineering Lab', contact: 'Contact & Footer' },
    },
    ru: {
      title: 'Настройки The Descent', lightNote: 'Предпросмотр The Descent доступен в тёмной теме.',
      environment: 'Окружение', motion: 'Движение окружения', effects: 'Эффекты',
      level: { solar: 'Солнечный свет', depth: 'Глубина', atmosphere: 'Атмосфера', parallax: 'Параллакс', particles: 'Частицы' },
      effect: { breathing: 'Пульсация света', suspendedMatter: 'Взвешенные частицы', depthDescent: 'Погружение', spatialParallax: 'Пространственный параллакс' },
      navigate: 'Перейти к разделу', choose: 'Выбрать раздел', reset: 'Сбросить', copy: 'Копировать JSON', export: 'Экспорт JSON',
      copied: 'Настройки скопированы.', manualCopy: 'Выделите и скопируйте настройки ниже.', json: 'Настройки в JSON',
      section: { home: 'Начало', work: 'Избранные работы', capabilities: 'Компетенции', about: 'Обо мне', experience: 'Опыт',
        'engineering-lab': 'Инженерная лаборатория', contact: 'Контакты' },
    },
  },
})

const sections = ['home', 'work', 'capabilities', 'about', 'experience', 'engineering-lab', 'contact'] as const
const tuner = ref<HTMLDetailsElement>()
const manualJson = ref<HTMLTextAreaElement>()
const config = defineModel<DescentConfig>({ required: true })
const notice = ref<'copied' | 'manualCopy'>()
const json = computed(() => JSON.stringify(config.value, null, 2))

function reset() {
  config.value = structuredClone(descentDefaults)
  notice.value = undefined
}

function closeTuner(restoreFocus = false) {
  if (!tuner.value?.open) return
  tuner.value.open = false
  if (restoreFocus) tuner.value.querySelector('summary')?.focus()
}

function jumpToSection(event: Event) {
  const select = event.target as HTMLSelectElement
  const section = document.getElementById(select.value)
  select.value = ''
  if (!section) return

  closeTuner(true)
  const focusTarget = section.hasAttribute('tabindex') ? section : section.querySelector<HTMLElement>('h1, h2')
  if (focusTarget && !focusTarget.hasAttribute('tabindex')) focusTarget.tabIndex = -1
  focusTarget?.focus({ preventScroll: true })
  const instant = !config.value.motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({ behavior: instant ? 'instant' : 'smooth' })
}

async function copyJson() {
  try {
    await navigator.clipboard.writeText(json.value)
    notice.value = 'copied'
  } catch {
    notice.value = 'manualCopy'
    await nextTick()
    manualJson.value?.focus()
    manualJson.value?.select()
  }
}

function exportJson() {
  const url = URL.createObjectURL(new Blob([json.value], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'descent-configuration.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

</script>

<style>
.descent-tuner {
  position: fixed;
  inset-block-start: 104px;
  inset-inline-end: .75rem;
  z-index: 19;
  inline-size: max-content;
  max-inline-size: calc(100% - 1.5rem);
  color: #f0eee7;
  background: #171615;
  border: 1px solid #8c7869;
  border-radius: .35rem;
  font: .8125rem/1.4 var(--bd-sans);
  color-scheme: dark;
  accent-color: #f58a53;
}

.descent-tuner summary { padding: .55rem .75rem; cursor: pointer; }
.descent-tuner :focus-visible { outline: 2px solid #f58a53; outline-offset: 2px; }

.descent-controls {
  display: grid;
  gap: .48rem;
  inline-size: min(19rem, calc(100vw - 1.65rem));
  max-block-size: calc(100dvh - 158px);
  overflow-y: auto;
  padding: .55rem .75rem .75rem;
  border-block-start: 1px solid #5b5148;
}

.descent-light-note { display: none; color: #e1c1ab; }
html[data-theme='light'] .descent-light-note { display: block; }
.descent-controls fieldset { display: grid; gap: .3rem; }
.descent-controls legend { margin-block-end: .25rem; color: #e1c1ab; }
.descent-controls label { cursor: pointer; }
.descent-slider { display: grid; grid-template-columns: 1fr auto; }
.descent-slider input { grid-column: 1 / -1; inline-size: 100%; }
.descent-jump { display: grid; gap: .25rem; }
.descent-actions { display: flex; flex-wrap: wrap; gap: .35rem; }

.descent-controls :is(button, select, textarea) {
  min-block-size: 32px;
  padding: .2rem .4rem;
  color: inherit;
  background: #272421;
  border: 1px solid #8c7869;
  border-radius: .2rem;
}

.descent-controls textarea { inline-size: 100%; min-block-size: 5rem; }

@media (max-width: 760px) {
  .descent-tuner { inset-block-start: 82px; }
  .descent-controls { max-block-size: calc(100dvh - 136px); }
}
</style>
