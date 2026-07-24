import { VACANCY_FEEDBACK_STATUS_CHOICES } from './constants';

export function getVacancyFeedbackStatusLabel(status: string): string {
  return (
    VACANCY_FEEDBACK_STATUS_CHOICES.find((choice) => choice.value === status)
      ?.label ?? status
  );
}

export function getVacancyFeedbackStatusColor(
  status: string,
): 'accent' | 'warning' | 'success' | 'danger' | 'default' {
  switch (status) {
    case 'new':
      return 'accent';
    case 'viewed':
      return 'warning';
    case 'invited':
      return 'success';
    case 'rejected':
      return 'danger';
    default:
      return 'default';
  }
}
