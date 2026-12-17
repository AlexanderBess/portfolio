<template>
  <div
    ref="world"
    class="descent-world"
    aria-hidden="true"
    :data-enabled="config.enabled || undefined"
    :data-motion="(config.motion && !hidden) || undefined"
    :data-breathing="config.effects.breathing || undefined"
    :data-matter="config.effects.suspendedMatter || undefined"
    :data-depth="config.effects.depthDescent || undefined"
    :data-parallax="(config.effects.spatialParallax && config.levels.parallax > 0) || undefined"
    :style="levels"
  >
    <div v-for="id in zones" :key="id" class="descent-zone" :data-zone="id" hidden>
      <div v-if="id === 'landscape'" class="descent-terrain"></div>
      <div v-if="id !== 'landscape'" class="descent-air"></div>
      <template v-if="id === 'work' || id === 'capabilities' || id === 'about'">
        <div class="descent-particles"></div>
        <div v-if="id === 'capabilities'" class="descent-forms"><i></i><i></i><i></i></div>
      </template>
      <div v-if="id === 'landscape'" class="descent-forms"><i></i><i></i><i></i></div>
    </div>
  </div>

  <details v-if="tunerEnabled" ref="tuner" class="descent-tuner" @keydown.esc="closeTuner(true)">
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { descentDefaults, effectKeys, levelKeys, readDescentConfig, saveDescentConfig } from './descentConfig'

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

const zones = ['home', 'work', 'capabilities', 'about', 'engineering-lab', 'contact', 'landscape'] as const
const sections = ['home', 'work', 'capabilities', 'about', 'experience', 'engineering-lab', 'contact'] as const
const world = ref<HTMLElement>()
const tuner = ref<HTMLDetailsElement>()
const manualJson = ref<HTMLTextAreaElement>()
const route = useRoute()
const tunerEnabled = computed(() => import.meta.env.DEV && route.query.lab === '1' && route.query.descent === '1' && route.query.tuner === '1')
const config = ref(tunerEnabled.value ? readDescentConfig() : structuredClone(descentDefaults))
const emit = defineEmits<{ environment: [enabled: boolean] }>()
const dark = ref(document.documentElement.dataset.theme !== 'light')
const hidden = ref(document.hidden)
const notice = ref<'copied' | 'manualCopy'>()
const json = computed(() => JSON.stringify(config.value, null, 2))
const levels = computed(() => Object.fromEntries(
  levelKeys.map(key => [`--descent-${key}`, config.value.levels[key] / 100]),
))

let viewportObserver: IntersectionObserver | undefined
let sizeObserver: ResizeObserver | undefined
let childObserver: MutationObserver | undefined
let themeObserver: MutationObserver | undefined

watch(tunerEnabled, enabled => {
  config.value = enabled ? readDescentConfig() : structuredClone(descentDefaults)
})
watch(json, () => { if (tunerEnabled.value) saveDescentConfig(config.value) })
watch(() => config.value.enabled && dark.value, active => emit('environment', active), { immediate: true })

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

function syncVisibility() {
  hidden.value = document.hidden
}

onMounted(() => {
  const layer = world.value
  const host = layer?.parentElement
  if (!layer || !host) return

  const fields = [...layer.querySelectorAll<HTMLElement>('.descent-zone')]
  const anchors = new Map<HTMLElement, HTMLElement>()
  const positionZones = () => {
    const { top, bottom } = host.getBoundingClientRect()
    const bounds = [...anchors].map(([field, anchor]) => [field, anchor.getBoundingClientRect()] as const)
    const labTop = bounds.find(([field]) => field.dataset.zone === 'engineering-lab')?.[1].top
    for (const [field, rect] of bounds) {
      field.style.setProperty('--zone-top', `${rect.top - top}px`)
      const layoutHeight = field.dataset.zone === 'landscape'
        ? bottom - rect.top
        : rect.height
      field.style.setProperty('--zone-height', `${layoutHeight}px`)
      if (field.dataset.zone === 'landscape' && labTop !== undefined) {
        field.style.setProperty('--landscape-lab', `${labTop - rect.top}px`)
      }
      field.hidden = false
    }
  }

  sizeObserver = new ResizeObserver(positionZones)
  viewportObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) target.toggleAttribute('data-visible', isIntersecting)
  })
  for (const field of fields) viewportObserver.observe(field)

  const observeAnchors = () => {
    sizeObserver?.disconnect()
    sizeObserver?.observe(host)
    anchors.clear()
    for (const field of fields) {
      const id = field.dataset.zone === 'landscape' ? 'about' : field.dataset.zone
      const anchor = host.querySelector(`#${id}`)?.closest<HTMLElement>('.bd-surface')
      if (anchor) {
        anchors.set(field, anchor)
        sizeObserver?.observe(anchor)
      } else {
        field.hidden = true
      }
    }
    positionZones()
  }
  childObserver = new MutationObserver(observeAnchors)
  childObserver.observe(host, { childList: true })
  observeAnchors()
  themeObserver = new MutationObserver(() => { dark.value = document.documentElement.dataset.theme !== 'light' })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  document.addEventListener('visibilitychange', syncVisibility)
})

onBeforeUnmount(() => {
  viewportObserver?.disconnect()
  sizeObserver?.disconnect()
  childObserver?.disconnect()
  themeObserver?.disconnect()
  document.removeEventListener('visibilitychange', syncVisibility)
})
</script>

<style src="./descent.css"></style>
