import { financeDictionary } from './financeDictionary';
import { kanbanDictionary } from './kanbanDictionary';
import { spaApiErrorDictionary } from './spaApiErrorDictionary';

export type Locale = 'ru' | 'en';

export const DEFAULT_LOCALE: Locale = 'ru';

const dictionary = {
  ru: { ...financeDictionary.ru, ...kanbanDictionary.ru, ...spaApiErrorDictionary.ru },
  en: { ...financeDictionary.en, ...kanbanDictionary.en, ...spaApiErrorDictionary.en },
} as const;

export type I18nKey = keyof typeof dictionary[Locale];

export const i18n = (
  key: I18nKey | string,
  locale: Locale = DEFAULT_LOCALE,
  values?: readonly string[],
): string => {
  const dict = dictionary[locale];
  const template = key in dict ? dict[key as I18nKey] : key;
  if (!values?.length) return template;
  let i = 0;
  return template.replace(/\{[^{}]+\}/g, (placeholder) =>
    i < values.length ? values[i++] : placeholder,
  );
};
