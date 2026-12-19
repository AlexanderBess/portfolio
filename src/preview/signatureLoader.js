(() => {
  const entry = document.currentScript.dataset.entry
  const loader = document.getElementById('signature-loader')
  const recovery = document.getElementById('signature-recovery')
  const retry = recovery.querySelector('button')
  const app = document.getElementById('app')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  // Leave a rendering opportunity between callbacks before the scene can create its context.
  const paint = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  const copy = {
    en: {
      phase: 'Preparing portfolio',
      failure: 'The portfolio could not start.',
      retry: 'Reload page',
    },
    ru: {
      phase: 'Подготовка портфолио',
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
  let loaderReleased = false
  let release
  const released = new Promise(resolve => { release = resolve })
  retry.addEventListener('click', () => location.reload())

  function releaseLoader() {
    if (loaderReleased) return
    loaderReleased = true
    app.inert = false
    release()
    loader.inert = true
    loader.dataset.phase = '2'
    loader.classList.add('leaving')
    if (reducedMotion.matches) loader.hidden = true
    else setTimeout(() => { loader.hidden = true }, 420)
  }

  window.signatureLoader = {
    paint,
    released,
    portfolioMounted() {
      homeMounted = true
      releaseLoader()
    },
  }
  app.inert = true
  loader.hidden = false

  // A pending import can still succeed. Recovery follows a failed import or mount.
  import(entry).then(async ({ portfolioReady }) => {
    await portfolioReady
    if (!homeMounted) throw new Error('The initial portfolio view did not mount.')
  }).catch(error => {
    if (homeMounted) return
    console.error('Portfolio startup failed', error)
    loader.hidden = true
    recovery.hidden = false
    retry.focus()
  })
})()
