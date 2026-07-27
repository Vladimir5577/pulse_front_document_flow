export const VACANCY_FEEDBACK_STATUS_CHOICES = [
  { value: 'new', label: 'Новый' },
  { value: 'viewed', label: 'Просмотрен' },
  { value: 'invited', label: 'Приглашён' },
  { value: 'rejected', label: 'Отказ' },
  { value: 'archived', label: 'Архив' },
] as const;

export const DEFAULT_VACANCY_FEEDBACK_PAGE_SIZE = 20;

export const VACANCY_FEEDBACK_DETAIL_MIN_SIZE = 30;
export const VACANCY_FEEDBACK_DETAIL_DEFAULT_SIZE_LG = 50;
export const VACANCY_FEEDBACK_DETAIL_DEFAULT_SIZE_XL = 50;
export const VACANCY_FEEDBACK_DETAIL_MAX_SIZE_LG = 80;
export const VACANCY_FEEDBACK_DETAIL_MAX_SIZE_XL = 80;

export const VACANCY_FEEDBACK_RESIZABLE_AUTO_SAVE_ID = 'vacancies-feedback:detail';
export const VACANCY_FEEDBACK_LIST_PANEL_ID = 'vacancies-feedback-list';
export const VACANCY_FEEDBACK_DETAIL_PANEL_ID = 'vacancies-feedback-detail';
