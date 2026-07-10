export const NEWS_FILTER_ALL = 'all';
export const NEWS_FILTER_UNACKNOWLEDGED = 'unacknowledged';

export function getNewsListFilterValue(selectedType: string, unacknowledgedOnly: boolean): string {
  if (unacknowledgedOnly) {
    return NEWS_FILTER_UNACKNOWLEDGED;
  }

  return selectedType || NEWS_FILTER_ALL;
}

export function parseNewsListFilterValue(value: string): {
  selectedType: string;
  unacknowledgedOnly: boolean;
} {
  if (value === NEWS_FILTER_UNACKNOWLEDGED) {
    return { selectedType: '', unacknowledgedOnly: true };
  }

  if (value === NEWS_FILTER_ALL) {
    return { selectedType: '', unacknowledgedOnly: false };
  }

  return { selectedType: value, unacknowledgedOnly: false };
}
