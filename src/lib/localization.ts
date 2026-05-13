export type Locale = 'ru' | 'en';

export const DEFAULT_LOCALE: Locale = 'ru';

const dictionary = {
  ru: {
    legalEntitiesTko: 'Бюджетные организации',
    populationTkoExport: 'Население',
    unknown1: 'Физические лица',
    unknown2: 'Юридические лица',
    unknown3: 'Прочие покупатели',
    contractorsTkoExport: 'Услуги по обращению с ТКО',
    landfillsMaintenance: 'Работы по полигонам',
    fuel: 'Задолженность по ГСМ',
    otherGoodsServices: 'Прочие расходы',
  },
  en: {
    legalEntitiesTko: 'Budget organizations',
    populationTkoExport: 'Population',
    unknown1: 'Individuals',
    unknown2: 'Legal entities',
    unknown3: 'Other buyers',
    contractorsTkoExport: 'Contractors (TKO)',
    landfillsMaintenance: 'Landfill maintenance',
    fuel: 'Fuel',
    otherGoodsServices: 'Other goods and services',
  },
} as const;

export type FinanceBreakdownLabelKey = keyof typeof dictionary[Locale];

export const i18n = (key: FinanceBreakdownLabelKey): string => {
  return dictionary[DEFAULT_LOCALE][key];
};
