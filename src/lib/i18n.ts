import de from '../i18n/de.json';
import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import it from '../i18n/it.json';

export const LANGS = ['de', 'fr', 'it', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type Key = keyof typeof de;
export const LANG_NAMES: Record<Lang, string> = { de: 'Deutsch', fr: 'Français', it: 'Italiano', en: 'English' };

// Each language is its own page, so the language never changes while the page is open.
const code = document.documentElement.lang.slice(0, 2) as Lang;
export const lang: Lang = LANGS.includes(code) ? code : 'de';
export const locale = { de: 'de-CH', fr: 'fr-CH', it: 'it-CH', en: 'en-GB' }[lang];
const dict: Record<Key, string> = { de, fr, it, en }[lang];

export function t(key: Key, values: Record<string, string> = {}): string {
  return dict[key].replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');
}
/** Name of a canton from its two letters. */
export const cantonName = (id: string): string => t(`c.${id}` as Parameters<typeof t>[0]);
/** "SH-ZH" is reported together. X and A are no cantons. */
export const areaName = (id: string): string => (id === 'X' || id === 'A' ? t(`q.${id}`) : id.split('-').map(cantonName).join(', '));
