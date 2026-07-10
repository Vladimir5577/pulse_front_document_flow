import type { CitizenAppealChoice } from '@/types/features/citizenAppeals';

export const CITIZEN_APPEAL_STATUS_CHOICES: readonly CitizenAppealChoice[] = [
  { value: 'new', label: 'Новое' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'done', label: 'Обработано' },
] as const;

export const CITIZEN_APPEAL_CITY_CHOICES: readonly CitizenAppealChoice[] = [
  { value: 'donetsk', label: 'Донецк' },
  { value: 'makeyevka', label: 'Макеевка' },
  { value: 'mariupol', label: 'Мариуполь' },
  { value: 'gorlovka', label: 'Горловка' },
  { value: 'enakievo', label: 'Енакиево' },
  { value: 'shakhtersk', label: 'Шахтёрск' },
  { value: 'torez', label: 'Торез' },
  { value: 'amvrosievka', label: 'Амвросиевка' },
  { value: 'yasinovataya', label: 'Ясиноватая' },
] as const;

export const CITIZEN_APPEAL_TYPE_CHOICES: readonly CitizenAppealChoice[] = [
  { value: 'individual_contract', label: 'Договор (физ. лицо)' },
  { value: 'legal_contract', label: 'Договор (юр. лицо)' },
  { value: 'receipt_data_correction', label: 'Корректировка квитанции' },
  { value: 'recalculation', label: 'Перерасчёт' },
  { value: 'waste_pickup_schedule', label: 'График вывоза мусора' },
  { value: 'illegal_dump', label: 'Несанкционированная свалка' },
  { value: 'bulky_waste', label: 'КГО' },
  { value: 'container_site_improvement', label: 'Контейнерная площадка' },
  { value: 'other', label: 'Другое' },
] as const;

export const DEFAULT_CITIZEN_APPEAL_PAGE_SIZE = 20;

export const CITIZEN_APPEAL_IMAGE_EXTENSIONS = new Set([
  'jpeg',
  'jpg',
  'png',
  'gif',
  'webp',
  'bmp',
]);
