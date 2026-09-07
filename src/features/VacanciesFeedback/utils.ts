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
