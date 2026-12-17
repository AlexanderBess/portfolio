(() => {
  const loader = document.getElementById('signature-loader')
  const recovery = document.getElementById('signature-recovery')
  const app = document.getElementById('app')
  const skip = loader.querySelector('button')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const waiting = new AbortController()
  // Leave a rendering opportunity between callbacks before the scene can create its context.
  const paint = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  const copy = {
    en: {
      intro: 'The entrance',
      bottom: 'Built with purpose.',
      skip: 'Continue to portfolio ↗',
      phase: ['Preparing portfolio', 'Preparing environment', 'Ready'],
      failure: 'The portfolio could not start.',
      retry: 'Reload page',
    },
    ru: {
      intro: 'Начало путешествия',
      bottom: 'Создано со смыслом.',
      skip: 'Перейти к портфолио ↗',
      phase: ['Подготовка портфолио', 'Подготовка пространства', 'Готово'],
      failure: 'Не удалось открыть портфолио.',
      retry: 'Перезагрузить страницу',
    },
  }
  let locale = 'en'
  try {
    if (localStorage.getItem('locale') === 'ru') locale = 'ru'
  } catch {}
  document.documentElement.lang = locale
  for (const element of document.querySelectorAll('#signature-loader [data-label], #signature-recovery [data-label]')) {
    const label = element.dataset.label
    element.textContent = label === 'phase' ? copy[locale].phase[0] : copy[locale][label]
  }

  let portfolioReady = false
  let labReady = false
  let labFallback = false
  let released = false

  function setPhase(phase) {
    loader.dataset.phase = phase
    loader.querySelector('[data-label="phase"]').textContent = copy[locale].phase[phase]
    loader.querySelector('[data-count]').textContent = `0${phase + 1} / 03`
  }

  function release(immediate = false) {
    if (released) return
    released = true
    const restoreFocus = loader.contains(document.activeElement)
    clearTimeout(budget)
    clearTimeout(watchdog)
    window.removeEventListener('error', onModuleError, true)
    window.removeEventListener('hashchange', stopWaiting)
    waiting.abort()
    app.inert = false
    loader.inert = true
    loader.classList.add('leaving')
    if (immediate || reducedMotion.matches) loader.hidden = true
    else setTimeout(() => { loader.hidden = true }, 420)
    if (restoreFocus) document.getElementById('top')?.focus({ preventScroll: true })
  }

  function update() {
    if (released || !portfolioReady) return
    if (labReady) setPhase(2)
    if (labReady || labFallback || waiting.signal.aborted) release()
    else setPhase(1)
  }

  function stopWaiting() {
    waiting.abort()
    update()
  }

  function recover() {
    release(true)
    recovery.hidden = false
  }

  function onModuleError(event) {
    if (event.target instanceof HTMLScriptElement && event.target.type === 'module' &&
        new URL(event.target.src).pathname.endsWith('/src/main.ts')) recover()
  }

  const budget = setTimeout(stopWaiting, 2500)
  const watchdog = setTimeout(recover, 10000)
  window.addEventListener('error', onModuleError, true)
  window.addEventListener('hashchange', stopWaiting)
  skip.addEventListener('click', stopWaiting)
  recovery.querySelector('button').addEventListener('click', () => location.reload())
  if (location.hash) stopWaiting()

  window.signatureLoader = {
    paint,
    waiting: waiting.signal,
    portfolioMounted() {
      portfolioReady = true
      recovery.hidden = true
      update()
    },
    labSettled(state) {
      labReady = state === 'ready'
      labFallback = state === 'fallback'
      update()
    },
  }
  app.inert = true
  loader.hidden = false
})()
