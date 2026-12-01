import french from './fr.json';
import german from './de.json';
import italian from './it.json';
import spanish from './es.json';
import russian from './ru.json';

export const languages = ['ar', 'en', 'fr', 'de', 'it', 'es', 'ru'] as const;
export type Lang = typeof languages[number];
export type BaseLang = 'ar' | 'en';
export const languageNames: Record<Lang, string> = {
  ar: 'العربية', en: 'English', fr: 'Français', de: 'Deutsch', it: 'Italiano', es: 'Español', ru: 'Русский',
};
export const languageLabels: Record<Lang, string> = {
  ar: 'اللغة', en: 'Language', fr: 'Langue', de: 'Sprache', it: 'Lingua', es: 'Idioma', ru: 'Язык',
};
export const openGraphLocales: Record<Lang, string> = {
  ar: 'ar_EG', en: 'en_US', fr: 'fr_FR', de: 'de_DE', it: 'it_IT', es: 'es_ES', ru: 'ru_RU',
};
const dictionaries: Record<Exclude<Lang, BaseLang>, Record<string, string>> = {
  fr: french, de: german, it: italian, es: spanish, ru: russian,
};

export function localePath(lang: Lang) { return lang === 'ar' ? '/' : `/${lang}/`; }
export function localeFrom(value: string | undefined): Lang {
  return languages.find(lang => lang === value) ?? 'ar';
}

export function translate(lang: Lang, english: string, arabic = english): string {
  if (lang === 'ar') return arabic;
  if (lang === 'en') return english;
  return dictionaries[lang][english.trim()] ?? english;
}

export function localized<T extends string>(lang: Lang, value: Record<BaseLang, T>) {
  return translate(lang, value.en, value.ar);
}

export function localizeFields<T extends Record<string, string | readonly string[]>>(lang: Lang, value: T): T {
  return Object.fromEntries(Object.entries(value).map(([key, text]) =>
    [key, typeof text === 'string' ? translate(lang, text) : text.map(item => translate(lang, item))])) as T;
}
