<template>
  <section id="capabilities" class="capabilities bd-surface" tabindex="-1" aria-labelledby="capabilities-title">
    <div class="bd-wrap">
      <p class="section-index bd-mono">
        <span><span class="accent">02 /</span> {{ t('betweenDimensions.capabilities.label') }}</span>
        <span>AB / Between Dimensions</span>
      </p>

      <div class="cap-layout">
        <div class="cap-intro">
          <h2 id="capabilities-title">{{ t('betweenDimensions.capabilities.title') }}<span class="accent">.</span></h2>
          <p>{{ t('betweenDimensions.capabilities.intro') }}</p>
          <div class="cap-proof-line bd-mono">{{ t('betweenDimensions.capabilities.since') }}</div>
          <div class="cap-links">
            <RouterLink to="#work">{{ t('betweenDimensions.capabilities.work') }} <span aria-hidden="true">↗</span></RouterLink>
            <a :href="'mailto:' + portfolioData.personalInfo.email">{{ t('betweenDimensions.capabilities.discuss') }} <span aria-hidden="true">↗</span></a>
          </div>
        </div>

        <div ref="rows" class="cap-rows">
          <div v-for="(group, index) in groups" :key="group.id" class="cap-row" :class="{ 'is-open': active === group.id }">
            <h3>
              <button
                class="cap-toggle"
                type="button"
                :aria-labelledby="'cap-title-' + group.id"
                :aria-expanded="active === group.id"
                :aria-controls="'cap-panel-' + group.id"
                @click="active = active === group.id ? null : group.id"
                @keydown.esc="close(group.id)"
              >
                <span class="cap-number bd-mono" aria-hidden="true">0{{ index + 1 }} /</span>
                <svg class="cap-symbol" viewBox="0 0 60 60" fill="none" stroke="currentColor" aria-hidden="true">
                  <path v-for="(path, part) in group.paths" :key="part" class="cap-symbol-part" :d="path" />
                </svg>
                <span class="cap-copy">
                  <span :id="'cap-title-' + group.id" class="cap-title">{{ groupText(group.id, 'title') }}</span>
                  <span class="cap-description">{{ groupText(group.id, 'summary') }}</span>
                  <span class="cap-stack bd-mono">{{ groupText(group.id, 'stack') }}</span>
                </span>
                <span class="cap-plus" aria-hidden="true"></span>
              </button>
            </h3>
            <div :id="'cap-panel-' + group.id" class="cap-panel" :inert="active !== group.id">
              <div class="cap-details">
                <ul>
                  <li v-for="task in 3" :key="task">{{ groupText(group.id, 'task' + task) }}</li>
                </ul>
                <p class="cap-proof bd-mono">
                  {{ groupText(group.id, 'proof') }}
                  <strong>{{ groupText(group.id, 'example') }}</strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { portfolioData } from '@/data/portfolioData'

const { t } = useI18n()
const groups = [
  { id: 'frontend', paths: ['M5 37 30 50 55 37', 'M5 30 30 43 55 30', 'M5 23 30 10 55 23 30 36Z M30 36V50'] },
  { id: 'product', paths: ['M5 30 30 7 55 30 30 53Z', 'M5 30H55 M30 7V53', 'M17.5 18.5 42.5 41.5 M42.5 18.5 17.5 41.5'] },
  { id: 'automation', paths: ['M9 9H51V51H9Z M12 12 24 24 M48 12 36 24 M48 48 36 36 M12 48 24 36', 'M13 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M55 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M55 51a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M13 51a4 4 0 1 1-8 0 4 4 0 1 1 8 0', 'M37 30a7 7 0 1 1-14 0 7 7 0 1 1 14 0'] },
] as const

type GroupId = typeof groups[number]['id']
const active = ref<GroupId | null>('frontend')
const rows = ref<HTMLElement>()
let resizeObserver: ResizeObserver | undefined

onMounted(() => {
  const list = rows.value
  if (!list || typeof ResizeObserver === 'undefined') return

  const details = [...list.querySelectorAll<HTMLElement>('.cap-details')]
  const toggles = [...list.querySelectorAll('.cap-toggle')]

  function updateHeights() {
    const heights = details.map(detail => detail.getBoundingClientRect().height)
    const closedHeight = toggles.reduce((height, toggle) => {
      const row = toggle.closest('.cap-row')!
      const border = getComputedStyle(row)
      return height + toggle.getBoundingClientRect().height
        + parseFloat(border.borderBlockStartWidth) + parseFloat(border.borderBlockEndWidth)
    }, 0)

    details.forEach((detail, index) => {
      detail.parentElement?.style.setProperty('--cap-content-height', heights[index] + 'px')
    })
    const [tallest = 0, nextTallest = 0] = [...heights].sort((a, b) => b - a)
    list?.style.setProperty('--cap-reserved-height', closedHeight + tallest + 'px')
    list?.style.setProperty('--cap-overlap-height', nextTallest + 'px')
  }

  updateHeights()
  resizeObserver = new ResizeObserver(updateHeights)
  for (const element of [...details, ...toggles]) {
    resizeObserver.observe(element, { box: 'border-box' })
  }
})

onBeforeUnmount(() => resizeObserver?.disconnect())

function groupText(id: GroupId, key: string) {
  return t('betweenDimensions.capabilities.' + id + '.' + key)
}

function close(id: GroupId) {
  if (active.value === id) active.value = null
}
</script>

<style scoped lang="scss">
.capabilities {
  --cap-padding-start: 102px;
  --cap-padding-end: 100px;
  padding-block: var(--cap-padding-start) var(--cap-padding-end);
}
.accent { color: var(--bd-accent); }

.section-index {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 29px;
  color: var(--bd-muted);
}

.cap-layout {
  display: grid;
  grid-template-columns: minmax(0, .91fr) minmax(0, 1.1fr);
  align-items: start;
  gap: clamp(36px, 7vw, 110px);
}

.cap-intro {
  h2 {
    font-size: clamp(44px, 5.4vw, 84px);
    font-weight: 650;
    line-height: .96;
    letter-spacing: -.065em;
  }

  p {
    max-width: 380px;
    margin: 25px 0 34px;
    color: var(--bd-muted);
    font-size: 17px;
    line-height: 1.55;
  }
}

.cap-proof-line {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--bd-muted);

  &::before {
    flex: none;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--bd-accent);
    content: '';
  }
}

.cap-links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin-top: 23px;
  font-size: 13px;

  a {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    border-bottom: 1px solid currentColor;
    color: var(--bd-accent);
  }

  a:first-child { color: var(--bd-muted); border-color: var(--bd-line); }
  a:hover { color: var(--bd-accent); }
}

.cap-rows {
  // Allow for overlapping panels only where the section spacing is too tight.
  block-size: calc(
    var(--cap-reserved-height) + max(0px, var(--cap-overlap-height) - var(--cap-padding-start) - var(--cap-padding-end))
  );
}

.cap-row {
  --cap-duration: 280ms;
  --cap-easing: ease-in-out;
  --cap-indent: 111px;
  border-top: 1px solid var(--bd-line);

  &:last-child { border-bottom: 1px solid var(--bd-line); }
  &.is-open {
    --cap-duration: 360ms;
    --cap-easing: cubic-bezier(.22, 1, .36, 1);
  }
}

.cap-toggle {
  display: grid;
  grid-template-columns: 34px 62px minmax(0, 1fr) 28px;
  align-items: center;
  gap: 15px;
  width: 100%;
  min-height: 134px;
  padding: 24px 0;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.cap-number {
  align-self: start;
  padding-top: 6px;
  color: var(--bd-muted);
}

.cap-symbol {
  width: 58px;
  aspect-ratio: 1;
  color: var(--bd-muted);
  transition: color 180ms ease;
}

.cap-row:last-child .cap-symbol-part:first-child { stroke-dasharray: 2 3; }
.is-open :is(.cap-number, .cap-symbol, .cap-plus) { color: var(--bd-accent); }

.cap-copy { display: grid; gap: 8px; }

.cap-title {
  font-size: clamp(23px, 2.45vw, 37px);
  font-weight: 650;
  letter-spacing: -.045em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.cap-description { color: var(--bd-muted); font-size: 14px; line-height: 1.45; }
.cap-stack { margin-top: 4px; color: var(--bd-muted); line-height: 1.5; }

.cap-plus {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  color: var(--bd-muted);
  transition: color 180ms ease;

  &::before, &::after {
    grid-area: 1 / 1;
    width: 18px;
    height: 1px;
    background: currentColor;
    content: '';
  }

  &::after {
    width: 1px;
    height: 18px;
  }
}

.is-open .cap-plus::after { visibility: hidden; }

.cap-panel {
  height: 0;
  overflow: hidden;
  transition: height var(--cap-duration) var(--cap-easing);
}

.cap-details {
  display: grid;
  gap: 20px;
  padding: 0 0 24px var(--cap-indent);
  opacity: 0;
  transform: translateY(-6px);
  transition: opacity var(--cap-duration) var(--cap-easing), transform var(--cap-duration) var(--cap-easing);

  ul { display: grid; gap: 8px; font-size: 13px; line-height: 1.45; }

  li {
    position: relative;
    padding-left: 13px;

    &::before {
      position: absolute;
      top: .55em;
      left: 0;
      width: 4px;
      height: 4px;
      background: var(--bd-accent);
      content: '';
    }
  }
}

.is-open .cap-panel { height: var(--cap-content-height, auto); }
.is-open .cap-details { opacity: 1; transform: translateY(0); }

.cap-proof {
  display: grid;
  gap: 5px;
  padding-left: 11px;
  border-left: 1px solid var(--bd-accent);
  color: var(--bd-muted);
  font-size: 9px;

  strong { color: var(--bd-accent); font-size: 10px; font-weight: 400; }
}

@media (max-width: 960px) {
  .cap-row { --cap-indent: 77px; }
  .cap-toggle { grid-template-columns: 25px 42px minmax(0, 1fr) 28px; gap: 10px; }
  .cap-symbol { width: 40px; }
}

@media (max-width: 760px) {
  .capabilities {
    --cap-padding-start: 55px;
    --cap-padding-end: 65px;
  }
  .section-index { margin-bottom: 20px; font-size: 9px; }
  .section-index > :last-child { display: none; }
  .cap-layout { grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .cap-intro h2 { font-size: clamp(39px, 11vw, 66px); }
  .cap-intro p { margin: 17px 0 20px; font-size: 15px; }
  .cap-links { margin-top: 14px; }
  .cap-row { --cap-indent: 33px; }
  .cap-toggle { grid-template-columns: 25px minmax(0, 1fr) 30px; gap: 8px; min-height: 0; padding: 20px 0; }
  .cap-symbol { display: none; }
  .cap-title { font-size: 25px; }
  .cap-description { font-size: 13px; }
  .cap-stack { margin-top: 0; font-size: 9px; }
}

</style>
