import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fr from './locales/fr.json';

export const LANGUAGE_STORAGE_KEY = 'eduflow_lang';
export type SupportedLanguage = 'en' | 'fr';

const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['en', 'fr'];

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    if (window.localStorage && typeof window.localStorage.getItem === 'function') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function resolveInitialLanguage(): SupportedLanguage {
  const storage = getSafeStorage();
  if (!storage) {
    return 'en';
  }
  const saved = storage.getItem(LANGUAGE_STORAGE_KEY);
  if (saved && SUPPORTED_LANGUAGES.includes(saved as SupportedLanguage)) {
    return saved as SupportedLanguage;
  }
  return 'en';
}

const initialLanguage = resolveInitialLanguage();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  supportedLngs: SUPPORTED_LANGUAGES,
  interpolation: {
    escapeValue: false,
  },
});

function syncDocumentLanguage(lng: string): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng === 'fr' ? 'fr' : 'en';
    document.documentElement.dir = 'ltr';
  }
}

syncDocumentLanguage(initialLanguage);

i18n.on('languageChanged', (lng: string) => {
  const normalized: SupportedLanguage = lng === 'fr' ? 'fr' : 'en';
  syncDocumentLanguage(normalized);
  const storage = getSafeStorage();
  if (storage) {
    storage.setItem(LANGUAGE_STORAGE_KEY, normalized);
  }
});

export default i18n;
