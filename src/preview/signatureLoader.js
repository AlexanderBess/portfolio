(() => {
  const entry = document.currentScript.dataset.entry
  const loader = document.getElementById('signature-loader')
  const recovery = document.getElementById('signature-recovery')
  const retry = recovery.querySelector('button')
  const app = document.getElementById('app')
  const status = loader.querySelector('[role="status"]')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const waiting = new AbortController()
  // Leave a rendering opportunity between callbacks before the scene can create its context.
  const paint = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  const copy = {
    en: {
      phase: 'Preparing portfolio',
      environment: 'Preparing environment',
      failure: 'The portfolio could not start.',
      retry: 'Reload page',
    },
    ru: {
      phase: 'Подготовка портфолио',
      environment: 'Подготовка пространства',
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
    element.textContent = copy[locale][element.dataset.label]
  }

  let homeMounted = false
  let portfolioReady = false
  let labState
  let finished = false

  function finish() {
    finished = true
    clearTimeout(budget)
    window.removeEventListener('hashchange', stopWaiting)
    waiting.abort()
    loader.inert = true
  }

  function release() {
    finish()
    app.inert = false
    loader.classList.add('leaving')
    if (reducedMotion.matches) loader.hidden = true
    else setTimeout(() => { loader.hidden = true }, 420)
  }

  function update() {
    if (finished || !portfolioReady) return
    if (labState === 'ready') loader.dataset.phase = '2'
    if (labState || waiting.signal.aborted) release()
    else {
      loader.dataset.phase = '1'
      status.textContent = copy[locale].environment
    }
  }

  function stopWaiting() {
    waiting.abort()
    update()
  }

  const budget = setTimeout(stopWaiting, 2500)
  window.addEventListener('hashchange', stopWaiting)
  retry.addEventListener('click', () => location.reload())
  if (location.hash) stopWaiting()

  window.signatureLoader = {
    paint,
    waiting: waiting.signal,
    portfolioMounted() { homeMounted = true },
    labSettled(state) {
      labState = state
      update()
    },
  }
  app.inert = true
  loader.hidden = false

  // A pending import can still succeed. Recovery follows a failed import or mount.
  import(entry).then(async ({ previewReady }) => {
    await previewReady
    if (!homeMounted) throw new Error('The initial portfolio view did not mount.')
  }).then(() => {
    portfolioReady = true
    update()
  }, error => {
    console.error('Portfolio startup failed', error)
    finish()
    loader.hidden = true
    recovery.hidden = false
    retry.focus()
  })
})()
