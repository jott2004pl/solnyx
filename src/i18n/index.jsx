import { createContext, useContext, useMemo } from 'react';
import { CORE_LOCALES } from './locales/core.js';
import { MORE_LOCALES } from './locales/more.js';

export const SUPPORTED_LANGUAGES = [
  { code: 'pl', locale: 'pl-PL', label: 'Polski', flag: '🇵🇱' },
  { code: 'en', locale: 'en-US', label: 'English', flag: '🇬🇧' },
  { code: 'de', locale: 'de-DE', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'cs', locale: 'cs-CZ', label: 'Čeština', flag: '🇨🇿' },
  { code: 'sk', locale: 'sk-SK', label: 'Slovenčina', flag: '🇸🇰' },
  { code: 'uk', locale: 'uk-UA', label: 'Українська', flag: '🇺🇦' },
  { code: 'hu', locale: 'hu-HU', label: 'Magyar', flag: '🇭🇺' },
  { code: 'hr', locale: 'hr-HR', label: 'Hrvatski', flag: '🇭🇷' },
  { code: 'sl', locale: 'sl-SI', label: 'Slovenščina', flag: '🇸🇮' },
  { code: 'sr', locale: 'sr-Latn-RS', label: 'Srpski (latinica)', flag: '🇷🇸' },
];

export const ALL_LOCALES = {
  ...CORE_LOCALES,
  ...MORE_LOCALES,
};

export function isSupportedLang(code) {
  return SUPPORTED_LANGUAGES.some((l) => l.code === code);
}

export function getLocaleForLang(lang) {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.locale || 'en-US';
}

export function detectSystemLanguage() {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const item of candidates) {
    if (!item) continue;
    const base = String(item).toLowerCase().split(/[-_]/)[0];
    if (isSupportedLang(base)) return base;
  }
  return 'en';
}

export function translate(lang, key, vars) {
  const dict = ALL_LOCALES[lang] || ALL_LOCALES.en;
  let str = dict[key] ?? ALL_LOCALES.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

const I18nContext = createContext({
  lang: 'en',
  locale: 'en-US',
  setLang: () => {},
  t: (key, vars) => translate('en', key, vars),
});

export function I18nProvider({ lang, onChangeLang, children }) {
  const safeLang = isSupportedLang(lang) ? lang : 'en';
  const value = useMemo(
    () => ({
      lang: safeLang,
      locale: getLocaleForLang(safeLang),
      setLang: onChangeLang,
      t: (key, vars) => translate(safeLang, key, vars),
    }),
    [safeLang, onChangeLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
