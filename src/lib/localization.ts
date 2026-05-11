export type Locale = 'ru' | 'en';

export const DEFAULT_LOCALE: Locale = 'ru';

const dictionary = {
  ru: {
    legalEntitiesTko: 'Бюджетные организации',
    populationTkoExport: 'Население',
    unknown1: 'Физические лица',
    unknown2: 'Юридические лица',
    unknown3: 'Прочие покупатели',
  },
  en: {
    legalEntitiesTko: 'Budget organizations',
    populationTkoExport: 'Population',
    unknown1: 'Individuals',
    unknown2: 'Legal entities',
    unknown3: 'Other buyers',
  },
} as const;

export const i18n = (key: keyof typeof dictionary[Locale]): string => {
  return dictionary[DEFAULT_LOCALE][key];
};
