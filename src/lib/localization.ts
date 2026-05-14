export type Locale = 'ru' | 'en';

export const DEFAULT_LOCALE: Locale = 'ru';

const dictionary = {
  ru: {
    // debit
    legalEntitiesTko: 'Бюджетные организации',
    populationTkoExport: 'Население',
    unknown1: 'Физические лица',
    unknown2: 'Юридические лица',
    unknown3: 'Прочие покупатели',
    otherPayments: 'Прочие покупатели',
    //credit
    contractorsTkoExport: 'Услуги по обращению с ТКО',
    landfillsMaintenance: 'Работы по полигонам',
    fuel: 'Задолженность по ГСМ',
    otherGoodsServices: 'Прочие расходы',
    otherCash: 'Прочие счета',
    // leftovers
    donetskBranch: 'Донецкий филиал',
    mariupolBranch: 'Мариупольский филиал',
    makeevkaBranch: 'Макеевский филиал',
    shakhterskBranch: 'Шахтерский филиал',
    gorlovkaBranch: 'Горловский филиал',
    yenakiieveBranch: 'Енакиевский филиал',
    amvrosiivkaBranch: 'Амвросиевский филиал',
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
    otherCash: 'Other debit',
    otherPayments: 'Other payments',
    donetskBranch: 'Donetsk branch',
    mariupolBranch: 'Mariupol branch',
    makeevkaBranch: 'Makeevka branch',
    shakhterskBranch: 'Shakhtersk branch',
    gorlovkaBranch: 'Horlivka branch',
    yenakiieveBranch: 'Yenakiieve branch',
    amvrosiivkaBranch: 'Amvrosiivka branch',
  },
} as const;

export type FinanceBreakdownLabelKey = keyof typeof dictionary[Locale];

export const i18nGetValueByKey = (
  value: string,
): FinanceBreakdownLabelKey | undefined => {
  const entries = Object.entries(dictionary[DEFAULT_LOCALE]) as Array<
    [FinanceBreakdownLabelKey, string]
  >;

  return entries.find(([, localizedValue]) => localizedValue === value)?.[0];
};


export const i18n = (key: FinanceBreakdownLabelKey): string => {
  return dictionary[DEFAULT_LOCALE][key];
};