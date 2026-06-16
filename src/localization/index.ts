import { financeDictionary } from './financeDictionary';
import { kanbanDictionary } from './kanbanDictionary';
import { spaApiErrorDictionary } from './spaApiErrorDictionary';

export type Locale = 'ru' | 'en';

export const DEFAULT_LOCALE: Locale = 'ru';

const dictionary = {
  ru: { ...financeDictionary.ru, ...kanbanDictionary.ru, ...spaApiErrorDictionary.ru },
  en: { ...financeDictionary.en, ...kanbanDictionary.en, ...spaApiErrorDictionary.en },
} as const;

export type FinanceBreakdownLabelKey = keyof typeof financeDictionary[Locale];
export type I18nKey = keyof typeof dictionary[Locale];

export const i18nGetValueByKey = (value: string): I18nKey | undefined => {
  const entries = Object.entries(dictionary[DEFAULT_LOCALE]) as Array<[I18nKey, string]>;

  return entries.find(([, localizedValue]) => localizedValue === value)?.[0];
};

export const i18n = (key: I18nKey | string, locale: Locale = DEFAULT_LOCALE): string => {
  const dict = dictionary[locale];
  if (key in dict) {
    return dict[key as I18nKey];
  }
  return key;
};
