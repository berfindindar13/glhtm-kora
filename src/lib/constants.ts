export interface VideoLanguageOption {
  code: string;
  nativeName: string;
}

export const VIDEO_LANGUAGES: readonly VideoLanguageOption[] = [
  { code: 'tr', nativeName: 'Türkçe' },
  { code: 'ku', nativeName: 'Kurdî (Kurmancî)' },
  { code: 'ar', nativeName: 'العربية' },
  { code: 'en', nativeName: 'English' },
  { code: 'ru', nativeName: 'Русский' },
  { code: 'fa', nativeName: 'فارسی' },
  { code: 'uk', nativeName: 'Українська' },
  { code: 'es', nativeName: 'Español' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'de', nativeName: 'Deutsch' },
] as const;

export const TOPICS = [
  'math',
  'science',
  'languages',
  'literacy',
  'history',
  'digital_skills',
  'health',
  'arts',
  'life_skills',
  'other',
] as const;

export type TopicId = (typeof TOPICS)[number];

export const VIDEO_LICENSES = ['CC BY', 'CC BY-SA', 'CC0'] as const;

export type VideoLicense = (typeof VIDEO_LICENSES)[number];

export const SECONDARY_VIDEO_QUALITIES = ['240p', '360p'] as const;

export type SecondaryVideoQuality = (typeof SECONDARY_VIDEO_QUALITIES)[number];

export const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB per file

export const MAX_THUMBNAIL_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per thumbnail

const languageMap = new Map(
  VIDEO_LANGUAGES.map((lang) => [lang.code, lang.nativeName]),
);

export function getVideoLanguageLabel(code: string): string {
  return languageMap.get(code) ?? code.toUpperCase();
}

export function getQualityLabel(
  quality: string,
  standardLabel: string,
): string {
  return quality.toLowerCase() === 'original' ? standardLabel : quality;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(1)} GB`;
}
