import type { VacancyChoice } from '@/types/features/vacancies';

export const VACANCY_CITY_CHOICES: readonly VacancyChoice[] = [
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

export const VACANCY_EMPLOYMENT_TYPE_CHOICES: readonly VacancyChoice[] = [
  { value: 'full_time', label: 'Полная занятость' },
  { value: 'part_time', label: 'Частичная занятость' },
  { value: 'internship', label: 'Стажировка' },
  { value: 'contract', label: 'Контракт' },
] as const;

export const VACANCY_SCHEDULE_CHOICES: readonly VacancyChoice[] = [
  { value: 'five_two', label: 'График 5/2' },
  { value: 'two_two', label: 'График 2/2' },
  { value: 'shift', label: 'Сменный' },
  { value: 'flexible', label: 'Гибкий' },
  { value: 'remote', label: 'Удалённо' },
] as const;

export const VACANCY_EXPERIENCE_CHOICES: readonly VacancyChoice[] = [
  { value: 'none', label: 'Без опыта' },
  { value: 'one_year', label: 'От 1 года' },
  { value: 'two_years', label: 'От 2 лет' },
  { value: 'three_years', label: 'От 3 лет' },
  { value: 'five_years', label: 'От 5 лет' },
] as const;

export const VACANCY_BODY_BLOCK_TYPES = [
  { value: 'requirements', label: 'Требования' },
  { value: 'duties', label: 'Обязанности' },
  { value: 'conditions', label: 'Условия' },
] as const;

/** Табы статуса публикации (значения query isPublished). */
export const VACANCY_PUBLISHED_TAB_CHOICES: readonly VacancyChoice[] = [
  { value: '1', label: 'Опубликована' },
  { value: '0', label: 'Скрыта' },
] as const;

export const DEFAULT_VACANCY_PAGE_SIZE = 20;

/** Минимальная ширина панели вакансии (% от группы Resizable). */
export const VACANCY_DETAIL_MIN_SIZE = 30;

export const VACANCY_DETAIL_DEFAULT_SIZE_LG = 50;
export const VACANCY_DETAIL_DEFAULT_SIZE_XL = 50;
export const VACANCY_DETAIL_MAX_SIZE_LG = 80;
export const VACANCY_DETAIL_MAX_SIZE_XL = 80;

export const VACANCY_RESIZABLE_AUTO_SAVE_ID = 'vacancies:detail';
export const VACANCY_LIST_PANEL_ID = 'vacancies-list';
export const VACANCY_DETAIL_PANEL_ID = 'vacancies-detail';
