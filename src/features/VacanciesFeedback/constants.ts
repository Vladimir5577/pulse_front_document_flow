export const VACANCY_FEEDBACK_STATUS_CHOICES = [
  { value: 'new', label: 'Новый' },
  { value: 'viewed', label: 'Просмотрен' },
  { value: 'invited', label: 'Приглашён' },
  { value: 'rejected', label: 'Отказ' },
  { value: 'archived', label: 'Архив' },
] as const;

export const DEFAULT_VACANCY_FEEDBACK_PAGE_SIZE = 20;
