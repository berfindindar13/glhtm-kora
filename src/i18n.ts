import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

export interface LocaleMeta {
  code: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

interface LocaleModule {
  default: {
    _meta?: Partial<LocaleMeta>;
    [key: string]: unknown;
  };
}

const STORAGE_KEY = 'kora:lang';
const FALLBACK_LANG = 'en';

// Adding a language = adding one JSON file under src/locales/.
const localeModules = import.meta.glob<LocaleModule>('./locales/*.json', {
  eager: true,
});

const resources: Record<string, { translation: Record<string, unknown> }> = {};
const discoveredLocales: LocaleMeta[] = [];

for (const [path, mod] of Object.entries(localeModules)) {
  const fileCode = path.split('/').pop()?.replace(/\.json$/, '') ?? '';
  const data = mod.default;
  const code = data._meta?.code ?? fileCode;
  if (!code) continue;

  const dir: 'ltr' | 'rtl' =
    data._meta?.dir === 'rtl' || code === 'ar' ? 'rtl' : 'ltr';
  const nativeName = data._meta?.nativeName ?? code.toUpperCase();

  discoveredLocales.push({ code, nativeName, dir });
  resources[code] = { translation: data };
}

// Keep deterministic display order with Turkish first, followed by the remaining launch languages.
const PREFERRED_ORDER = ['tr', 'ku', 'ar', 'en', 'ru'];
export const SUPPORTED_LOCALES: LocaleMeta[] = discoveredLocales.sort((a, b) => {
  const ia = PREFERRED_ORDER.indexOf(a.code);
  const ib = PREFERRED_ORDER.indexOf(b.code);
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.code.localeCompare(b.code);
});

const localeByCode = new Map(SUPPORTED_LOCALES.map((loc) => [loc.code, loc]));

const LANGUAGE_ALIASES: Record<string, string> = {
  ckb: 'ku',
  kmr: 'ku',
};

function mapBrowserLanguageTag(tag: string): string | null {
  const normalized = tag.trim().toLowerCase();
  if (!normalized) return null;
  const primary = normalized.split(/[-_]/)[0] ?? '';
  if (!primary) return null;
  const mapped = LANGUAGE_ALIASES[primary] ?? primary;
  return localeByCode.has(mapped) ? mapped : null;
}

function resolveInitialLanguage(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && localeByCode.has(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted webviews.
  }

  const candidates: string[] = [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    candidates.push(...navigator.languages);
  }
  if (navigator.language) {
    candidates.push(navigator.language);
  }

  for (const tag of candidates) {
    const matched = mapBrowserLanguageTag(tag);
    if (matched) return matched;
  }

  return FALLBACK_LANG;
}

export function applyDocumentDirection(langCode: string): void {
  const meta = localeByCode.get(langCode);
  const dir = meta?.dir ?? (langCode === 'ar' ? 'rtl' : 'ltr');
  document.documentElement.lang = langCode;
  document.documentElement.dir = dir;
}

const initialLanguage = resolveInitialLanguage();

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: FALLBACK_LANG,
  interpolation: {
    escapeValue: false,
  },
});

applyDocumentDirection(initialLanguage);

i18n.on('languageChanged', (lng) => {
  applyDocumentDirection(lng);
  try {
    window.localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    // Ignore storage access errors.
  }
});

export default i18n;
