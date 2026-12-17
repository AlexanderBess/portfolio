import { createI18n } from 'vue-i18n'
import { watch } from 'vue'
import en from './locales/en.json'
import ru from './locales/ru.json'

let savedLocale = 'en'
try {
  if (localStorage.getItem('locale') === 'ru') savedLocale = 'ru'
} catch {}

// Keep <html lang> in sync with the active locale (SR pronunciation, SEO)
document.documentElement.lang = savedLocale

const i18n = createI18n({
  legacy: false,
  locale: savedLocale,
  fallbackLocale: 'en',
  messages: {
    en,
    ru
  }
})

watch(i18n.global.locale, locale => {
  document.title = i18n.global.t('metadata.title')
  document.documentElement.lang = locale
}, { immediate: true })

export default i18n
