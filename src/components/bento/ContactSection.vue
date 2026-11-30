<template>
  <div class="contact bd-surface">
    <div class="bd-wrap">
      <section id="contact" tabindex="-1" aria-labelledby="contact-heading">
        <div class="contact-index bd-mono">
          <p><span class="accent">04 /</span> {{ copy('chapter') }}</p>
          <p class="availability">{{ copy('availability') }}</p>
        </div>

        <div class="contact-intro">
          <div class="contact-copy">
            <h2 id="contact-heading">
              <span>{{ copy('firstLine') }}</span>
              <span>{{ copy('secondLine') }}</span>
              <span class="accent">{{ copy('thirdLine') }}</span>
            </h2>
            <p class="description">{{ copy('description') }}</p>

            <div class="actions">
              <a class="primary-action" :href="emailHref">
                {{ copy('start') }}
                <ArrowUpRight v-bind="icon" />
              </a>
              <a class="cv-action" :href="getCvUrl(locale)" :download="getCvFilename(locale)">
                {{ copy('download') }}
                <ArrowDown v-bind="icon" />
              </a>
            </div>
          </div>

          <figure class="signature" :class="{ waiting: signatureState === 'waiting', assembling: signatureState === 'assembling' }">
            <div
              ref="signatureMark"
              class="signature-mark"
              aria-hidden="true"
              @animationend.self="signatureState = 'settled'"
            >
              <span class="signature-piece signature-a"></span>
              <span class="signature-piece signature-b"></span>
            </div>
            <figcaption class="bd-mono">{{ copy('signature') }}</figcaption>
          </figure>
        </div>
      </section>

      <footer role="contentinfo">
        <div class="contact-links">
          <div class="link-group">
            <h3 class="bd-mono">{{ copy('direct') }}</h3>
            <ul>
              <li>
                <a :href="emailHref">{{ copy('email') }} <ArrowUpRight v-bind="icon" /></a>
              </li>
              <li>
                <a :href="telegramHref" target="_blank" rel="noopener noreferrer">
                  Telegram <ArrowUpRight v-bind="icon" />
                </a>
              </li>
            </ul>
          </div>

          <div class="link-group">
            <h3 class="bd-mono">{{ copy('professional') }}</h3>
            <ul>
              <li v-for="social in socials" :key="social.label">
                <a :href="social.href" target="_blank" rel="noopener noreferrer">
                  {{ social.label }} <ArrowUpRight v-bind="icon" />
                </a>
              </li>
            </ul>
          </div>

          <div class="link-group">
            <h3 class="bd-mono">{{ copy('resume') }}</h3>
            <ul>
              <li v-for="cv in resumes" :key="cv.language">
                <a :href="getCvUrl(cv.language)" :download="getCvFilename(cv.language)" :lang="cv.language">
                  {{ cv.label }} <ArrowDown v-bind="icon" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div class="footer-line">
          <p>© {{ year }} <span lang="en">{{ personalInfo.name }}</span></p>
          <p class="footer-brand bd-mono" lang="en">Human × Engineering</p>
          <RouterLink class="back-to-top" to="#top" aria-current-value="false">
            {{ copy('backToTop') }} <ArrowUp v-bind="icon" />
          </RouterLink>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-vue-next'
import { portfolioData } from '@/data/portfolioData'
import { getCvFilename, getCvUrl } from '@/utils/cv'

const { t, locale } = useI18n()
const { personalInfo } = portfolioData
const emailHref = 'mailto:' + personalInfo.email
const telegramHref = 'https://t.me/' + personalInfo.telegram.replace(/^@/, '')
const socials = [
  { label: 'LinkedIn', href: personalInfo.linkedin },
  { label: 'GitHub', href: personalInfo.github },
]
const resumes = [
  { language: 'en', label: 'English' },
  { language: 'ru', label: 'Русский' },
]
const icon = { size: 14, strokeWidth: 1.5, 'aria-hidden': true }
const year = new Date().getFullYear()

const signatureMark = ref<HTMLElement>()
const signatureState = ref<'waiting' | 'assembling' | 'settled'>('settled')
let observer: IntersectionObserver | undefined
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

function copy(key: string) {
  return t('betweenDimensions.contact.' + key)
}

function settleSignature(event: MediaQueryListEvent) {
  if (!event.matches) return

  observer?.disconnect()
  signatureState.value = 'settled'
}

onMounted(() => {
  const mark = signatureMark.value
  if (!mark || motion.matches || !('IntersectionObserver' in window)) return

  signatureState.value = 'waiting'
  motion.addEventListener('change', settleSignature)
  observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting || signatureState.value !== 'waiting') return

    observer?.disconnect()
    signatureState.value = 'assembling'
  })
  observer.observe(mark)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  motion.removeEventListener('change', settleSignature)
})
</script>

<style scoped lang="scss">
.contact {
  padding-block: 100px 18px;
  overflow: clip;
}

.accent { color: var(--bd-accent); }

.contact-index {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  color: var(--bd-muted);
}

.availability {
  display: flex;
  align-items: center;
  gap: 8px;

  &::before {
    content: '';
    flex: 0 0 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--bd-accent);
  }
}

.contact-intro {
  position: relative;
  isolation: isolate;
  padding-block: 68px 65px;
}

.contact-copy { position: relative; }

h2 {
  font-size: clamp(48px, 7.35vw, 106px);
  font-weight: 700;
  line-height: .96;
  letter-spacing: -.075em;

  span { display: block; }
}

.description {
  max-width: 490px;
  margin: 30px 0 24px;
  color: var(--bd-muted);
  font-size: 16px;
  line-height: 1.7;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 26px;
  row-gap: 10px;
}

a {
  display: inline-flex;
  align-items: center;
  gap: 18px;
  text-decoration: none;

  svg { flex: none; }
}

.primary-action {
  gap: 22px;
  min-height: 50px;
  padding: 0 19px;
  background: var(--bd-accent);
  color: var(--bd-primary-text);
  font-size: 14px;
  font-weight: 650;
  transition: background-color .2s;

  &:hover { background: color-mix(in srgb, var(--bd-accent) 90%, var(--bd-bg)); }
  &:active { background: color-mix(in srgb, var(--bd-accent) 84%, var(--bd-bg)); }
}

.cv-action,
.link-group a {
  min-height: 36px;
  color: var(--bd-text);
  font-size: 14px;
  transition: color .2s;

  &:is(:hover, :active, :focus-visible) { color: var(--bd-accent); }
}

.cv-action { gap: 8px; min-height: 44px; }
.link-group svg { color: var(--bd-accent); }

.signature {
  --signature-image: url('/between-dimensions/logo-dark.svg');
  position: absolute;
  z-index: -1;
  inset: 11% 0 12% auto;
  width: 41%;
  display: grid;
  place-items: center;
  pointer-events: none;

  &::before {
    content: '';
    position: absolute;
    inset: -40% -22%;
    background: radial-gradient(ellipse, color-mix(in srgb, var(--bd-accent) 13%, transparent), transparent 66%);
  }

  figcaption {
    position: absolute;
    right: 4px;
    bottom: 3px;
    color: var(--bd-muted);
    font-size: 9px;
    opacity: .72;
  }
}

html[data-theme='light'] .signature {
  --signature-image: url('/between-dimensions/logo-light.svg');
}

.signature-mark {
  position: relative;
  width: min(100%, 420px);
  aspect-ratio: 145 / 104;
  opacity: .15;
}

.signature-piece {
  position: absolute;
  inset: 0;
  background: var(--signature-image) center / contain no-repeat;
}

// Split along the negative space between the A (including its dot) and B.
.signature-a {
  clip-path: polygon(0 0, 49% 0, 50% 42%, 53% 56%, 60% 71%, 65% 86%, 65% 100%, 0 100%);
  --assembly-offset: -22px;
}

.signature-b {
  clip-path: polygon(49% 0, 100% 0, 100% 100%, 65% 100%, 65% 86%, 60% 71%, 53% 56%, 50% 42%);
  --assembly-offset: 22px;
  --assembly-delay: .12s;
}

@media (prefers-reduced-motion: no-preference) {
  .waiting {
    &::before,
    .signature-mark { opacity: 0; }
  }

  .assembling {
    &::before { animation: signature-afterglow 1.25s ease-in-out both; }
    .signature-mark { animation: signature-reveal 1.25s ease-out both; }
    .signature-piece { animation: signature-assemble .85s cubic-bezier(.2, .7, .25, 1) var(--assembly-delay, 0s) both; }
  }
}

@keyframes signature-reveal {
  from { opacity: 0; }
  55% { opacity: .29; }
  to { opacity: .15; }
}

@keyframes signature-assemble {
  from { opacity: 0; transform: translateX(var(--assembly-offset)); }
  to { opacity: 1; transform: translateX(0); }
}

@keyframes signature-afterglow {
  from { opacity: 0; }
  55% { opacity: 1.6; }
  to { opacity: 1; }
}

.contact-links {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px 34px;
  padding-block: 28px 24px;
  border-top: 1px solid var(--bd-line);

  h3 { margin-bottom: 12px; color: var(--bd-muted); }
  ul { list-style: none; }
}

.footer-line {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px 16px;
  padding-top: 8px;
  border-top: 1px solid var(--bd-line);
  color: var(--bd-muted);
  font-size: 10px;
}

.back-to-top {
  justify-self: end;
  min-height: 44px;
  gap: 2px;
  color: var(--bd-accent);

  svg { width: 10px; height: 10px; }
  &:is(:hover, :active) { text-decoration: underline; }
}

@media (max-width: 760px) {
  .contact { padding-block: 50px 34px; }
  .contact-index { font-size: 8px; letter-spacing: .06em; }
  .availability { text-align: right; }
  .contact-intro { padding-block: 42px 40px; }
  h2 { font-size: clamp(32px, 10.8vw, 66px); }
  .description { margin: 22px 0 20px; font-size: 14px; line-height: 1.55; }
  .actions { column-gap: 15px; }
  .primary-action { min-height: 44px; gap: 12px; padding-inline: 13px; font-size: 13px; }
  .cv-action { font-size: 13px; }

  .signature {
    inset: 64px -12px auto auto;
    width: 48%;
    figcaption { display: none; }
  }

  .contact-links {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 14px;
    padding-block: 24px;

    h3 { font-size: 9px; }
    a { min-height: 44px; }
  }

  .footer-line { grid-template-columns: 1fr auto; row-gap: 0; }
  .footer-brand { grid-row: 2; font-size: 8px; }
}
</style>
