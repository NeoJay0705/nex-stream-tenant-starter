import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import zhTW from './zh-TW.json';
import { detectLocale, type Locale } from './locale';

function applyDocumentLang(locale: Locale) {
  document.documentElement.lang = locale;
}

export function initI18n(): Promise<unknown> {
  const lng = detectLocale();
  applyDocumentLang(lng);
  i18n.on('languageChanged', (l) => applyDocumentLang(l as Locale));
  return i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, 'zh-TW': { translation: zhTW } },
    lng,
    fallbackLng: 'en',
    supportedLngs: ['en', 'zh-TW'],
    keySeparator: false,
    nsSeparator: false,
    // Single braces like ICU / Flutter ARB placeholders: "{name}'s live".
    interpolation: { prefix: '{', suffix: '}', escapeValue: false },
    initAsync: false,
  });
}

export default i18n;
